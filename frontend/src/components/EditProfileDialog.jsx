import { useEffect, useRef, useState } from 'react';
import Modal from './Modal.jsx';
import Avatar from './Avatar.jsx';
import AvatarCropper from './AvatarCropper.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';

const MAX_PICK = 10 * 1024 * 1024;   // big originals are fine, they get shrunk to 512 x 512
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const EMPTY_SKIN = { tone: '', undertone: '', type: '' };

export default function EditProfileDialog({ onClose, onSaved }) {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);
  const [bio, setBio] = useState(user.bio || '');
  const [skin, setSkin] = useState({ ...EMPTY_SKIN, ...(user.skin || {}) });
  const [showSkin, setShowSkin] = useState(!!user.showSkin);
  const [source, setSource] = useState(null);     // the photo you picked
  const [file, setFile] = useState(null);         // the cropped 512 x 512 version
  const [cropping, setCropping] = useState(false);
  const [preview, setPreview] = useState('');
  const [removePhoto, setRemovePhoto] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const shownPhoto = preview || (removePhoto ? null : user.avatarUrl);
  const noSkin = !skin.tone && !skin.undertone && !skin.type;

  const onPick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!TYPES.includes(f.type)) return setErr('Use a JPG, PNG, or WEBP photo.');
    if (f.size > MAX_PICK) return setErr('That photo is over 10 MB. Choose a smaller one.');
    setErr(''); setSource(f); setCropping(true);
  };

  const cropped = (f) => { setFile(f); setRemovePhoto(false); setCropping(false); setErr(''); };
  const cancelCrop = () => { setCropping(false); if (!file) setSource(null); };
  const dropPhoto = () => { setFile(null); setSource(null); setRemovePhoto(true); };

  const clearSkin = () => {
    setSkin(EMPTY_SKIN);
    setShowSkin(false);
    toast('Skin details cleared. Press Save profile to keep this.');
  };

  const save = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      if (file) {
        const form = new FormData();
        form.append('avatar', file);
        await api('/auth/me/avatar', { method: 'POST', form });
      } else if (removePhoto && user.avatarUrl) {
        await api('/auth/me/avatar', { method: 'DELETE' });
      }
      await api('/auth/me', { method: 'PATCH', body: { bio, skin, showSkin } });
      await refresh();
      toast('Profile saved!');
      onSaved?.();
      onClose();
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <Modal title={cropping ? 'Adjust your photo' : 'Edit profile'} onClose={onClose}>
      {cropping && source ? (
        <AvatarCropper file={source} onCancel={cancelCrop} onDone={cropped} />
      ) : (
        <form onSubmit={save} noValidate>
          <div className="flex items-center gap-4">
            <Avatar name={user.username} src={shownPhoto} size={88} />
            <div className="flex flex-wrap items-center gap-2">
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onPick} />
              <button type="button" className="btn ghost small" onClick={() => fileRef.current?.click()}>
                {shownPhoto ? 'Change photo' : 'Add photo'}
              </button>
              {source && file && (
                <button type="button" className="btn ghost small" onClick={() => setCropping(true)}>Adjust photo</button>
              )}
              {shownPhoto && <button type="button" className="link danger" onClick={dropPhoto}>Remove</button>}
              <p className="field-hint w-full !m-0">JPG, PNG, or WEBP. You can zoom and move it after choosing.</p>
            </div>
          </div>

          <label>Bio
            <textarea rows={2} maxLength={200} value={bio} onChange={e => setBio(e.target.value)}
              placeholder="Tell people about yourself (up to 200 characters)" />
          </label>
          <p className="field-hint !mt-0">{bio.length}/200</p>

          <p className="muted !mb-0">
            Skin details are optional. They help others see which looks might suit you.
            You can hide or clear them any time.
          </p>
          <label>Skin tone
            <input value={skin.tone} maxLength={30} onChange={e => setSkin({ ...skin, tone: e.target.value })}
              placeholder="e.g. fair, medium, deep" />
          </label>
          <label>Undertone
            <input value={skin.undertone} maxLength={30} onChange={e => setSkin({ ...skin, undertone: e.target.value })}
              placeholder="warm, cool, or neutral" />
          </label>
          <label>Skin type
            <input value={skin.type} maxLength={30} onChange={e => setSkin({ ...skin, type: e.target.value })}
              placeholder="oily, dry, combination, or normal" />
          </label>

          <label className="check">
            <input type="checkbox" checked={showSkin} onChange={e => setShowSkin(e.target.checked)} />
            Show these details on my public profile
          </label>

          <button type="button" className="btn ghost small" onClick={clearSkin} disabled={noSkin && !showSkin}>
            Clear skin details
          </button>

          {err && <p className="field-error" role="alert">{err}</p>}
          <div className="actions">
            <button className="btn small" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
            <button type="button" className="link" onClick={onClose}>Cancel</button>
          </div>
        </form>
      )}
    </Modal>
  );
}