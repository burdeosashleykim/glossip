import { Link } from 'react-router-dom';
import { peso } from '../utils/format.js';

export default function PostCard({ post, list }) {
  return (
    <Link to={`/post/${post.id}`} state={list ? { list } : undefined} className="card">
      <span className="pill tl" aria-label={`${post.likeCount} likes`}>♥ {post.likeCount}</span>
      <span className="pill tr" aria-label={`${post.commentCount} comments`}>✎ {post.commentCount}</span>
      <img src={post.images[0]} alt={post.title} loading="lazy" />
      <div className="card-body">
        <h3>{post.title}</h3>
        <p className="muted">@{post.author.username}</p>
        {post.products.length > 0 && (
          <p><span className="price">{peso(post.totalCost)}</span> <span className="muted">· {post.products.length} product{post.products.length === 1 ? '' : 's'}</span></p>
        )}
        <div className="chips">{post.tags.slice(0, 2).map(t => <span key={t} className="chip">#{t}</span>)}</div>
      </div>
    </Link>
  );
}