import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './polish.css';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <main className="load-screen"><strong>Grafik gagal ditampilkan</strong><p>Muat ulang halaman untuk mencoba kembali. Jika masih terjadi, periksa tanggal data dan laporkan halaman yang sedang dibuka.</p><button onClick={() => window.location.reload()}>Muat ulang</button></main>;
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(<ErrorBoundary><App /></ErrorBoundary>);
