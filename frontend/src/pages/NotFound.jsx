import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="py-16">
      <div className="eyebrow mb-3">404</div>
      <h1 className="text-3xl font-semibold tracking-tight">Nothing lives at this address.</h1>
      <p className="mt-2 text-muted">The page may have moved, or the link is mistyped.</p>
      <Link to="/" className="btn btn-primary mt-6">Back to dashboard</Link>
    </div>
  );
}
