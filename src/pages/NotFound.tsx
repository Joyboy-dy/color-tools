import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-32 text-center">
      <div>
        <h1 className="mb-2 text-4xl font-bold text-foreground">404</h1>
        <p className="mb-6 text-muted-foreground">This page does not exist.</p>
        <Link to="/" className="text-sm font-medium text-foreground underline underline-offset-4">Back to the tools</Link>
      </div>
    </div>
  );
}
