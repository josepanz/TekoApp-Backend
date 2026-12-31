/* eslint-disable */
/**
 * Suite: baja efectiva de una cuenta con datos en Postgres, Mongo y S3 (MinIO): después no queda el
 *        email, el teléfono, el documento, el nombre ni la dirección originales, ni sus archivos.
 * Casos: CP-BE-CMP-031..033 (ver test/qa/casos/CP-CMP.md)
 * Tipo: e2e   Prioridad: P1
 * Precondiciones: pnpm e2e:up + e2e:seed; fixture admin. Los datos se crean por API; lo que no tiene
 *        endpoint directo (teléfono, documento, keys) se escribe en la DB e2e.
 * Trazabilidad: openspec/decisions.md, "Baja de cuenta: anonimización completa".
 */
import {
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getConnectionToken } from '@nestjs/mongoose';
import { randomInt } from 'crypto';
import { Connection } from 'mongoose';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import { AccountDeletionAnonymizationJob } from '../../src/api/account-deletion/jobs/account-deletion-anonymization.job';
import {
  bearer,
  bootApp,
  E2eApp,
  FIXTURE,
  login,
  PREFIX,
  uniqueSuffix,
  unwrap,
  staffToken,
} from './helpers/e2e-app';
import {
  acceptConsent,
  ApprovedPro,
  createApprovedPro,
  firstServiceTypeId,
  NewUser,
  plomeriaCategoryId,
  registerUser,
  tinyPdf,
  tinyPng,
} from './helpers/w2';
import { completedService, sleep } from './helpers/w3';

const BUCKET = process.env.S3_BUCKET_NAME!;

describe('Baja de cuenta: no queda PII (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let mongo: Connection;
  let s3: S3Client;
  let admin: string;
  let staff: string;
  let categoryId: number;
  let serviceTypeId: number;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    mongo = ctx.app.get<Connection>(getConnectionToken());
    s3 = ctx.app.get(S3Client, { strict: false });
    admin = (await login(http, FIXTURE.admin.email, FIXTURE.admin.password))
      .accessToken;
    staff = await staffToken();
    categoryId = await plomeriaCategoryId(http);
    serviceTypeId = await firstServiceTypeId(http);
  });

  afterAll(async () => {
    await ctx?.close();
  });

  /** Datos identificables y únicos por corrida, para buscarlos por texto después de la baja. */
  const identity = () => ({
    phone: `09${randomInt(10_000_000, 99_999_999)}`,
    document: `${randomInt(10_000_000, 99_999_999)}`,
    firstName: `Nombre${uniqueSuffix()}`,
    address: `Calle Secreta ${uniqueSuffix()}`,
  });

  /** Tablas de Postgres (incluida la auditoría) cuyas filas contienen el texto. */
  const tablesContaining = async (text: string): Promise<string[]> => {
    const tables = await db.$queryRawUnsafe<{ table_name: string }[]>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
    );
    const found: string[] = [];
    for (const { table_name } of tables) {
      // nosemgrep: nombres de tabla leídos de information_schema; el valor va parametrizado
      const [{ total }] = await db.$queryRawUnsafe<{ total: number }[]>(
        `SELECT count(*)::int AS total FROM "${table_name}" t WHERE strpos(t::text, $1) > 0`,
        text,
      );
      if (total > 0) found.push(table_name);
    }
    return found;
  };

  const mongoContaining = async (text: string): Promise<string[]> => {
    const found: string[] = [];
    for (const { name } of await mongo.db!.listCollections().toArray()) {
      const docs = await mongo.db!.collection(name).find({}).toArray();
      if (JSON.stringify(docs).includes(text)) found.push(name);
    }
    return found;
  };

  const existingKeys = async (): Promise<string[]> => {
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const page = await s3.send(
        new ListObjectsV2Command({ Bucket: BUCKET, ContinuationToken: token }),
      );
      keys.push(...(page.Contents ?? []).map((o) => o.Key!));
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
    return keys;
  };

  const upload = async (
    token: string,
    path: string,
    file: Buffer,
    filename: string,
    contentType: string,
  ): Promise<string> => {
    const res = await http
      .post(`${PREFIX}${path}`)
      .set(bearer(token))
      .attach('file', file, { filename, contentType })
      .expect(201);
    return unwrap(res.body).key as string;
  };

  const pkOf = async (u: NewUser) =>
    (
      await db.extended.users.findFirstOrThrow({
        where: { referenceId: u.referenceId },
        select: { id: true },
      })
    ).id;

  /** Pide la baja, vence la ventana de gracia, corre el job y espera el borrado externo (cola). */
  const deleteAccount = async (u: NewUser, keys: string[]) => {
    await http
      .post(`${PREFIX}/auth/me/deletion-request`)
      .set(bearer(u.token))
      .expect(200);
    await db.extended.users.update({
      where: { id: await pkOf(u) },
      data: { deletionScheduledAt: new Date(Date.now() - 60_000) },
    });
    await ctx.app.get(AccountDeletionAnonymizationJob).run();
    for (let i = 0; i < 60; i++) {
      const left = await existingKeys();
      if (!keys.some((k) => left.includes(k))) return;
      await sleep(500);
    }
  };

  const assertNoTrace = async (values: string[]) => {
    for (const value of values) {
      expect({ value, tables: await tablesContaining(value) }).toEqual({
        value,
        tables: [],
      });
      expect({ value, collections: await mongoContaining(value) }).toEqual({
        value,
        collections: [],
      });
    }
  };

  // CP-BE-CMP-031
  it('cliente: se borran sus datos, direcciones, reseña, notificaciones, avatar y fotos', async () => {
    const data = identity();
    const pro = await createApprovedPro(http, staff, categoryId);
    const u = await registerUser(http, 'anon', data.firstName);
    const pk = await pkOf(u);
    await db.extended.users.update({
      where: { id: pk },
      data: {
        status: 'ACTIVE',
        phoneNumber: data.phone,
        documentNumber: data.document,
      },
    });
    const avatar = await upload(
      u.token,
      '/uploads/avatar',
      tinyPng(),
      'yo.png',
      'image/png',
    );
    await db.extended.users.update({
      where: { id: pk },
      data: { avatarKey: avatar },
    });
    const photo = await upload(
      u.token,
      '/uploads/image',
      tinyPng(),
      'casa.png',
      'image/png',
    );
    const svc = await completedService(
      http,
      u.token,
      pro,
      categoryId,
      serviceTypeId,
    );
    await db.extended.services.updateMany({
      where: { userId: pk },
      data: {
        address: data.address,
        description: `Llamar al ${data.phone}`,
        images: [photo],
      },
    });
    const review = `Soy ${data.firstName}, mi cel ${data.phone}`;
    await http
      .post(`${PREFIX}/ratings`)
      .set(bearer(u.token))
      .send({
        professionalId: pro.referenceId,
        serviceRequestId: svc.referenceId,
        type: 'CLIENT_TO_PROFESSIONAL',
        rating: 5,
        comment: review,
      })
      .expect(201);
    await mongo.db!.collection('notifications').insertOne({
      userId: pk,
      type: 'promotion',
      title: 'Hola',
      message: `Hola ${data.firstName}`,
    });

    await deleteAccount(u, [avatar, photo]);

    await assertNoTrace([
      u.email,
      data.phone,
      data.document,
      data.firstName,
      data.address,
    ]);
    expect(
      await mongo
        .db!.collection('notifications')
        .countDocuments({ userId: pk }),
    ).toBe(0);
    const keys = await existingKeys();
    expect(keys).not.toContain(avatar);
    expect(keys).not.toContain(photo);
    // la calificación agregada se conserva, sin texto y sin autor visible
    const rating = await db.extended.rating.findFirstOrThrow({
      where: { userId: pk },
    });
    expect(Number(rating.rating)).toBe(5);
    expect(rating.review).toBeNull();
    expect(rating.isAnonymous).toBe(true);
  });

  // CP-BE-CMP-032
  it('profesional: se borran documentos, portafolio y documentos de comercio', async () => {
    const data = identity();
    const p: ApprovedPro = await createApprovedPro(http, staff, categoryId);
    const pk = await pkOf(p);
    await db.extended.users.update({
      where: { id: pk },
      data: {
        status: 'ACTIVE',
        firstName: data.firstName,
        phoneNumber: data.phone,
        documentNumber: data.document,
      },
    });
    await db.extended.professionals.update({
      where: { id: p.proId },
      data: { description: `Contacto ${data.phone}` },
    });
    await acceptConsent(http, p.token, 'DATA_PROCESSING_CONSENT');
    await acceptConsent(http, p.token, 'IMAGE_USAGE_CONSENT');
    const types = unwrap(
      (
        await http
          .get(`${PREFIX}/professional-document-types`)
          .set(bearer(p.token))
          .expect(200)
      ).body,
    );
    const typeRef = ((Array.isArray(types) ? types : types.data) as any[])[0]
      .referenceId;
    await http
      .post(`${PREFIX}/professionals/me/documents`)
      .set(bearer(p.token))
      .field('professionalDocumentTypeReferenceId', typeRef)
      .attach('file', tinyPdf(), {
        filename: 'cedula.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);
    await http
      .post(`${PREFIX}/professionals/me/portfolio`)
      .set(bearer(p.token))
      .attach('file', tinyPng(), {
        filename: 'obra.png',
        contentType: 'image/png',
      })
      .expect(201);
    // Documentos de comercio: viven bajo una carpeta del usuario, sin fila que los referencie.
    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: `onboarding/merchants/${p.referenceId}/1/frente.pdf`,
        Body: tinyPdf(),
      }),
    );

    const merchantPrefix = `onboarding/merchants/${p.referenceId}/`;
    const keys = [
      ...(
        await db.extended.professionalDocuments.findMany({
          where: { professionalId: p.proId },
        })
      ).map((d) => d.fileKey!),
      ...(
        await db.extended.professionalPortfolioItems.findMany({
          where: { professionalId: p.proId },
        })
      ).map((i) => i.fileKey),
      ...(await existingKeys()).filter((k) => k.startsWith(merchantPrefix)),
    ];
    expect(keys.length).toBeGreaterThanOrEqual(3);

    await deleteAccount(p, keys);

    await assertNoTrace([p.email, data.phone, data.document, data.firstName]);
    const left = await existingKeys();
    expect(left.filter((k) => keys.includes(k))).toEqual([]);
    expect(left.filter((k) => k.startsWith(merchantPrefix))).toEqual([]);
  });

  // CP-BE-CMP-033
  it('no borra un archivo ajeno que la cuenta eliminada mencionaba', async () => {
    const owner = await createApprovedPro(http, staff, categoryId);
    const attacker = await registerUser(http, 'anon', 'Ajeno');
    await db.extended.users.update({
      where: { id: await pkOf(attacker) },
      data: { status: 'ACTIVE' },
    });
    const foreign = await upload(
      owner.token,
      '/uploads/avatar',
      tinyPng(),
      'ajeno.png',
      'image/png',
    );
    await db.extended.users.update({
      where: { id: await pkOf(owner) },
      data: { avatarKey: foreign },
    });
    await db.extended.users.update({
      where: { id: await pkOf(attacker) },
      data: { avatarKey: foreign },
    });

    await deleteAccount(attacker, []);
    await sleep(2000);

    expect(await existingKeys()).toContain(foreign);
  });
});
