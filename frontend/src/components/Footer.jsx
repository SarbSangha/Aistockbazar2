import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer>
      <div className="wrap bar">
        <a className="logo" href="#top"><img src="/arc/arc.svg" alt="" /><span><b>AI</b>STOCKBAZAR</span></a>
        <a href="#archive">Browse images</a><a href="#collections">Collections</a><a href="#pricing">Pricing</a>
        <Link to="/admin">Contributors</Link>
        <small>© 2026 AIStockBazar</small>
      </div>
    </footer>
  );
}
