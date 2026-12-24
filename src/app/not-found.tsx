import Link from "next/link";

export default function NotFound() {
    return (
        <main className="auth-layout">
            <h1>Page not found</h1>
            <p className="muted">This page doesn’t exist.</p>
            <Link className="button secondary" href="/">
                Return home
            </Link>
        </main>
    );
}
