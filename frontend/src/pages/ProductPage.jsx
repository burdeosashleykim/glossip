import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { peso, shortDate } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import ProductImage from '../components/ProductImage.jsx';
import ReportDialog from '../components/ReportDialog.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';

function Stars({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Your rating" className="flex gap-1">
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} type="button" role="radio" aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)}
          className={'text-3xl leading-none ' + (n <= value ? 'text-maroon' : 'text-pink-200')}>★</button>
      ))}
    </div>
  );
}
const starText = (avg) => '★'.repeat(Math.round(avg)) + '☆'.repeat(5 - Math.round(avg));

export default function ProductPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const isStaff = ['admin', 'moderator'].includes(user?.role);
  const [data, setData] = useState(null);
  const [reviews, setReviews] = useState({ average: null, count: 0, reviews: [] });
  const [all, setAll] = useState([]);
  const [inKit, setInKit] = useState(false);
  const [inWish, setInWish] = useState(false);
  const [dupeId, setDupeId] = useState('');
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [reportId, setReportId] = useState(null);
  const [dupeOpen, setDupeOpen] = useState(false);     
  const [reviewOpen, setReviewOpen] = useState(false); 
  const [formErr, setFormErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api('/products/' + id));
      const r = await api(`/products/${id}/reviews`);
      setReviews(r);
      const mine = user && r.reviews.find(x => x.authorId === user.id);
      setRating(mine ? mine.rating : 0);
      setReviewText(mine ? mine.text : '');
      if (user) {
        const [kit, wish] = await Promise.all([api('/kit'), api('/wishlist')]);
        setInKit(kit.some(x => x.id === Number(id)));
        setInWish(wish.some(x => x.id === Number(id)));
      }
    } catch (e) { setErr(e.message); }
  }, [id, user]);

  useEffect(() => { load(); api('/products').then(setAll).catch(() => {}); }, [load]);

  if (err) return <p className="error">{err}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  const { product: p, similar, dupes } = data;
  const mineReview = user ? reviews.reviews.find(r => r.authorId === user.id) : null;
  const run = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, 'error'); } };

  const toggleKit = run(async () => {
    if (inKit) { await api(`/kit/${p.id}`, { method: 'DELETE' }); toast('Removed from My Kit.'); }
    else { await api('/kit', { method: 'POST', body: { productId: p.id } }); toast('Added to My Kit.'); }
    await load();
  });
  const toggleWish = run(async () => {
    if (inWish) { await api(`/wishlist/${p.id}`, { method: 'DELETE' }); toast('Removed from your wishlist.'); }
    else { await api('/wishlist', { method: 'POST', body: { productId: p.id } }); toast('Added to your wishlist.'); }
    await load();
  });
  const vote = run(async (did, value) => {
    await api(`/dupes/${did}/vote`, { method: 'POST', body: { value } });
    toast(value === 1 ? 'Marked as a good dupe.' : 'Marked as not a dupe.');
    await load();
  });

  // ----- "Submit a dupe" pop-up -----
  const openDupe = () => { setFormErr(''); setDupeId(''); setNotes(''); setDupeOpen(true); };
  const submitDupe = async (e) => {
    e.preventDefault(); setFormErr('');
    if (!dupeId) return setFormErr('Pick the product that is a dupe of this one.');
    setBusy(true);
    try {
      await api('/dupes', { method: 'POST', body: { productId: p.id, dupeId, notes } });
      setDupeOpen(false);
      toast('Successfully submitted');
      await load();
    } catch (e) { setFormErr(e.message); }
    setBusy(false);
  };

  // ----- "Post a review" pop-up -----
  const openReview = () => {
    setFormErr('');
    setRating(mineReview ? mineReview.rating : 0);
    setReviewText(mineReview ? mineReview.text || '' : '');
    setReviewOpen(true);
  };
  const submitReview = async (e) => {
    e.preventDefault(); setFormErr('');
    if (!rating) return setFormErr('Pick a star rating first.');
    setBusy(true);
    try {
      await api(`/products/${id}/reviews`, { method: 'POST', body: { rating, text: reviewText } });
      setReviewOpen(false);
      toast('Successfully submitted');
      await load();
    } catch (e) { setFormErr(e.message); }
    setBusy(false);
  };
  const removeReview = run(async () => {
    await api(`/products/${id}/reviews`, { method: 'DELETE' });
    setRating(0); setReviewText('');
    toast('Review deleted.');
    await load();
  });

  return (
    <>
      <Link to="/products" className="btn ghost small mb-3 inline-flex items-center gap-2">← All products</Link>

      <section className="window">
        <div className="window-title">PRODUCT</div>
        <div className="window-body">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <ProductImage src={p.imageUrl} alt={`${p.brand} ${p.name}`}
              className="aspect-[4/5] w-full shrink-0 rounded-3xl !text-7xl sm:w-72 md:w-[24rem]" />
            <div className="min-w-0 flex-1">
              <h1 className="!mb-2">{p.name}</h1>
              <p>{p.brand}{p.shade ? ` · ${p.shade}` : ''} <span className="chip">{p.category}</span> {p.finish && <span className="chip">{p.finish}</span>}</p>
              <p><b className="price text-3xl">{peso(p.price)}</b></p>
              <p className="muted text-sm">Price last updated {shortDate(p.priceUpdated)}</p>
              <p aria-label={reviews.count ? `Average rating ${reviews.average} out of 5` : 'No ratings yet'}>
                {reviews.count
                  ? <><span className="text-maroon">{starText(reviews.average)}</span> <b>{reviews.average}</b> <span className="muted">({reviews.count} review{reviews.count === 1 ? '' : 's'})</span></>
                  : <span className="muted">No ratings yet</span>}
              </p>
              {user && !isStaff && (
                <div className="actions">
                  <button type="button" className={'btn small' + (inKit ? '' : ' ghost')} onClick={toggleKit}>{inKit ? '✓ In My Kit' : '+ I own this'}</button>
                  <button type="button" className={'btn small' + (inWish ? '' : ' ghost')} onClick={toggleWish}>{inWish ? '♥ On wishlist' : '♡ Want to try'}</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="!mb-0">Dupes</h3>
          {user && !isStaff && <button type="button" className="btn small" onClick={openDupe}>Submit a dupe</button>}
        </div>
        <p className="notice">Community opinion only. A dupe is not a guarantee of matching ingredients, shade, or safety. Check the label if you have allergies.</p>
        {dupes.length === 0 && <p className="empty mt-3">No dupes yet.{user && !isStaff ? ' Know one? Tap “Submit a dupe”.' : ''}</p>}
        {dupes.map(d => {
          const other = d.productId === p.id ? d.dupe : d.original;
          return (
            <div key={d.id} className="comment">
              <div className="row">
                <Link to={`/products/${other.id}`}><b>{other.brand} {other.name}</b></Link>
                <span>{peso(other.price)}</span>
                {d.saving > 0 && d.productId === p.id && <span className="chip on">Save {peso(d.saving)}</span>}
                <span className="chip">{d.score === null ? `Needs more votes (${d.voteCount})` : `${d.score}% say it’s a dupe`}</span>
              </div>
              {d.notes && <p>{d.notes}</p>}
              <div className="actions">
                {user && !isStaff && !d.mine && <>
                  <button type="button" className={'btn small' + (d.myVote === 1 ? '' : ' ghost')} onClick={() => vote(d.id, 1)}>Good dupe</button>
                  <button type="button" className={'btn small' + (d.myVote === -1 ? '' : ' ghost')} onClick={() => vote(d.id, -1)}>Not a dupe</button>
                  <button type="button" className="link" onClick={() => setReportId(d.id)}>Report</button>
                </>}
                <span className="muted">added by @{d.author}</span>
              </div>
            </div>
          );
        })}
        {!user && <p className="muted mt-3"><Link to="/login" className="link">Log in</Link> to submit or vote on dupes.</p>}
      </section>

      <section className="panel">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="!mb-0">Reviews</h3>
          {user && !isStaff && (
            <div className="flex items-center gap-3">
              {mineReview && <button type="button" className="link danger text-sm" onClick={removeReview}>Delete my review</button>}
              <button type="button" className="btn small" onClick={openReview}>{mineReview ? 'Edit my review' : 'Post a review'}</button>
            </div>
          )}
        </div>
        {!user && <p className="muted"><Link to="/login" className="link">Log in</Link> to rate this product.</p>}
        {reviews.reviews.length === 0 ? <p className="empty">No reviews yet.</p> : reviews.reviews.map(r => (
          <div key={r.id} className="comment">
            <div className="row"><b>@{r.author}</b><span className="text-maroon">{starText(r.rating)}</span></div>
            {r.text && <p>{r.text}</p>}
          </div>
        ))}
      </section>

      <section className="panel">
        <h3>Similar products</h3>
        <p className="muted">Same category and finish, at a similar price.</p>
        {similar.length === 0 ? <p className="empty mt-3">Nothing similar in the catalog yet.</p> : (
          <div className="grid products mt-3">
            {similar.map(s => (
              <Link key={s.id} to={`/products/${s.id}`}
                className="panel product !m-0 flex flex-col !p-2 transition hover:-translate-y-1">
                <ProductImage src={s.imageUrl} alt={`${s.brand} ${s.name}`}
                  className="aspect-[4/5] w-full rounded-[18px] !text-5xl" />
                <div className="flex flex-1 flex-col px-2 pb-2 pt-3">
                  <h3 className="line-clamp-2 min-h-[2.3em] !mb-1">{s.name}</h3>
                  <p className="muted !m-0 truncate text-sm">{s.brand}{s.shade ? ` · ${s.shade}` : ''}</p>
                  <b className="price mt-auto pt-2 text-lg">{peso(s.price)}</b>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {reportId && <ReportDialog targetType="dupe" targetId={reportId} label="dupe" onClose={() => setReportId(null)} />}

      {/* the product page stays visible behind these pop-ups */}
      {dupeOpen && (
        <Modal title="Submit a dupe" onClose={() => setDupeOpen(false)}>
          <form onSubmit={submitDupe} noValidate>
            <p className="muted !m-0">Which product is a dupe of <b>{p.brand} {p.name}</b>?</p>
            <label>Dupe product
              <select value={dupeId} onChange={e => { setDupeId(e.target.value); setFormErr(''); }}>
                <option value="">Pick a product…</option>
                {all.filter(x => x.id !== p.id).map(x => (
                  <option key={x.id} value={x.id}>{x.brand} {x.name}{x.shade ? ` (${x.shade})` : ''} · {peso(x.price)}</option>
                ))}
              </select>
            </label>
            <label>Your comment (optional)
              <textarea rows={3} maxLength={300} value={notes} onChange={e => setNotes(e.target.value)}
                placeholder="How close is it? (shade, texture, finish, longevity)" />
            </label>
            {formErr && <p className="field-error" role="alert">{formErr}</p>}
            <div className="actions">
              <button className="btn small" disabled={busy}>{busy ? 'Submitting…' : 'Submit'}</button>
              <button type="button" className="btn ghost small" onClick={() => setDupeOpen(false)}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}

      {reviewOpen && (
        <Modal title={mineReview ? 'Edit your review' : 'Post a review'} onClose={() => setReviewOpen(false)}>
          <form onSubmit={submitReview} noValidate>
            <p className="muted !m-0">How was <b>{p.brand} {p.name}</b>?</p>
            <div className="my-3">
              <Stars value={rating} onChange={(n) => { setRating(n); setFormErr(''); }} />
            </div>
            <label>Your comment (optional)
              <textarea rows={4} maxLength={500} value={reviewText} onChange={e => setReviewText(e.target.value)}
                placeholder="How did it wear?" />
            </label>
            {formErr && <p className="field-error" role="alert">{formErr}</p>}
            <div className="actions">
              <button className="btn small" disabled={busy}>{busy ? 'Submitting…' : 'Submit'}</button>
              <button type="button" className="btn ghost small" onClick={() => setReviewOpen(false)}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}