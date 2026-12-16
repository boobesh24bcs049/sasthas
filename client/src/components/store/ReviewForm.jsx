import { useState } from 'react';
import { storeApi } from '../../services/store';

export function ReviewForm({ productId, review, onSaved }) {
  const [state, setState] = useState({});
  async function submit(event) {
    event.preventDefault();
    if (state.busy) return;
    const fields = new FormData(event.currentTarget);
    const comment = fields.get('comment').trim();
    if (comment.length < 2) {
      setState({ error: 'Please write at least two characters.' });
      return;
    }
    setState({ busy: true });
    try {
      await storeApi.review(productId, { rating: Number(fields.get('rating')), comment });
      setState({ saved: true });
      onSaved();
    } catch (reason) {
      setState({ error: reason.message });
    }
  }

  return <details className="mt-4 max-w-xl rounded-xl border border-charcoal/10 bg-white p-4">
    <summary className="min-h-11 cursor-pointer py-2 font-medium">{review ? 'Edit your review' : 'Write a review'}</summary>
    <form onSubmit={submit} onChange={() => { if (state.saved || state.error) setState({}); }}>
      <fieldset disabled={state.busy} className="grid min-w-0 gap-3">
        <label htmlFor="review-rating">Rating</label><select id="review-rating" className="field mt-0" name="rating" defaultValue={review?.rating || ''} required>
          <option value="" disabled>Choose a rating</option>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'star' : 'stars'}</option>)}
        </select>
        <label>Your review<textarea className="field" name="comment" rows={4} minLength={2} maxLength={2000} defaultValue={review?.comment} required /></label>
        {state.error && <p role="alert" className="rounded-lg bg-maroon p-3 text-white">{state.error}</p>}
        {state.saved && <p role="status">Your review was saved.</p>}
        <button className="justify-self-start rounded-full bg-gold px-5 font-medium">{state.busy ? 'Saving…' : 'Save review'}</button>
      </fieldset>
    </form>
  </details>;
}
