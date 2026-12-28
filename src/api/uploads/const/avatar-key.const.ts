/**
 * Las claves de avatar llevan el `referenceId` de quien subió la foto: es lo que permite validar
 * dueño y tipo antes de que la clave quede asociada a un perfil.
 */
export const avatarKeyPrefix = (ownerReferenceId: string): string =>
  `avatar_${ownerReferenceId}_`;

export const isAvatarKeyOf = (
  key: string,
  ownerReferenceId: string,
): boolean => {
  const prefix = avatarKeyPrefix(ownerReferenceId);
  return (
    key.startsWith(prefix) &&
    /^[0-9a-f]{16}\.jpg$/.test(key.slice(prefix.length))
  );
};
