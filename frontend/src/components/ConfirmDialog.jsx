import Modal from './Modal.jsx';

export default function ConfirmDialog({ title, message, confirmLabel = 'Delete', onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose} size="sm" center>
      <p className="!mt-0 text-center">{message}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button type="button" className="btn ghost small" onClick={onClose}>Cancel</button>
        <button type="button" className="btn small danger-btn" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}