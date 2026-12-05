export function publicUser(u, viewer) {
  const self = viewer && viewer.id === u.id;
  const skin = { tone: u.skin_tone, undertone: u.skin_undertone, type: u.skin_type };
  return {
    id: u.id,
    username: u.username,
    bio: u.bio,
    role: u.role,
    avatarUrl: u.avatar_url || null,
    createdAt: u.created_at,
    ...(self ? { email: u.email, status: u.status, showSkin: !!u.show_skin } : {}),
    skin: self || u.show_skin ? skin : null,
  };
}