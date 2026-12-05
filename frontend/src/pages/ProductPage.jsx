import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { peso, shortDate } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import ProductImage from '../components/ProductImage.jsx';
import ReportDialog from '../components/ReportDialog.jsx';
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
  const submitDupe = run(async (e) => {
    e.preventDefault();
    if (!dupeId) { toast('Pick a product first.', 'error'); return; }
    await api('/dupes', { method: 'POST', body: { productId: p.id, dupeId, notes } });
    setDupeId(''); setNotes('');
    toast('Dupe submitted. Thanks!');
    await load();
  });
  const submitReview = run(async (e) => {
    e.preventDefault();
    if (!rating) { toast('Pick a star rating first.', 'error'); return; }
    await api(`/products/${id}/reviews`, { method: 'POST', body: { rating, text: reviewText } });
    toast('Review saved.');
    await load();
  });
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
          <div className="flex flex-col gap-4 sm:flex-row">
            <ProductImage src={p.imageUrl} alt={`${p.brand} ${p.name}`}
              className="aspect-square w-full shrink-0 rounded-2xl sm:w-56" />
            <div className="min-w-0 flex-1">
              <h1>{p.name}</h1>
              <p>{p.brand}{p.shade ? ` · ${p.shade}` : ''} <span className="chip">{p.category}</span> {p.finish && <span className="chip">{p.finish}</span>}</p>
              <p><b className="price text-xl">{peso(p.price)}</b> <span className="muted">· price last updated {shortDate(p.priceUpdated)}</span></p>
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
        <h3>Dupes</h3>
        <p className="notice">Community opinion only. A dupe is not a guarantee of matching ingredients, shade, or safety. Check the label if you have allergies.</p>
        {dupes.length === 0 && <p className="empty mt-3">No dupes yet. Know one? Add it below.</p>}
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
        {user && !isStaff ? (
          <form onSubmit={submitDupe} className="inline-form">
            <select aria-label="Dupe product" value={dupeId} onChange={e => setDupeId(e.target.value)}>
              <option value="">Pick a product that is a dupe of this one</option>
              {all.filter(x => x.id !== p.id).map(x => <option key={x.id} value={x.id}>{x.brand} {x.name} ({peso(x.price)})</option>)}
            </select>
            <input aria-label="Notes" placeholder="How close is it? (shade, texture, finish, longevity)" value={notes} onChange={e => setNotes(e.target.value)} />
            <button className="btn small">Submit dupe</button>
          </form>
                ) : isStaff ? null : <p className="muted"><Link to="/login" className="link">Log in</Link> to submit or vote on dupes.</p>}
      </section>

      <section className="panel">
        <h3>Reviews</h3>
        {user && !isStaff ? (
          <form onSubmit={submitReview} className="mb-4">
            <Stars value={rating} onChange={setRating} />
            <textarea aria-label="Your review" rows={2} maxLength={500} className="mt-2" placeholder="How did it wear? (optional)"
              value={reviewText} onChange={e => setReviewText(e.target.value)} />
            <div className="actions">
              <button className="btn small">Save review</button>
              {reviews.reviews.some(r => r.authorId === user.id) && <button type="button" className="link danger" onClick={removeReview}>Delete my review</button>}
            </div>
          </form>
                ) : isStaff ? null : <p className="muted"><Link to="/login" className="link">Log in</Link> to rate this product.</p>}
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
              <Link key={s.id} to={`/products/${s.id}`} className="panel product !m-0 transition hover:-translate-y-1">
                <ProductImage src={s.imageUrl} alt={`${s.brand} ${s.name}`} className="mb-3 aspect-[4/3] w-full rounded-2xl" />
                <h3>{s.name}</h3>
                <p className="muted">{s.brand}{s.shade ? ` · ${s.shade}` : ''}</p>
                <b className="price">{peso(s.price)}</b>
              </Link>
            ))}
          </div>
        )}
      </section>

      {reportId && <ReportDialog targetType="dupe" targetId={reportId} label="dupe" onClose={() => setReportId(null)} />}
    </>
  );
}