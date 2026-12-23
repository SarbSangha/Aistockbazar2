import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import Icon from '../icons';
import { useHome } from '../pages/Home';
import { useStore } from '../store';
import CategoryButtons from './CategoryButtons';

export default function Header() {
  const { panel, togglePanel, navOpen, setNavOpen, openLibrary } = useHome();
  const { saved } = useStore();
  const { user, account, openSignIn } = useAuth();
  return (
    <header>
      <div className="wrap bar">
        <a href="#top" className="logo" aria-label="AIStockBazar home"><img src="/arc/arc.svg" alt="" /><span><b>AI</b>STOCKBAZAR</span></a>
        <nav id="nav" className={navOpen ? 'open' : undefined}>
          <div className="position">
            <button type="button" data-panel="explore" aria-expanded={panel === 'explore'} onClick={() => togglePanel('explore')}>
              Explore <Icon name="down" />
            </button>
            <div className="popup" id="explore" hidden={panel !== 'explore'}><CategoryButtons fresh /></div>
          </div>
          <a href="#collections">Collections</a><a href="#pricing">Pricing</a><a href="#licensing">Licensing</a>
        </nav>
        <div className="account">
          {user ? (
            <Link to="/account" id="signin" aria-label="Your account">
              <Icon name="user" /><span className="word">Account</span>
              {account && <b className="credits" title="Download credits left">{account.credits}</b>}
            </Link>
          ) : (
            <button type="button" id="signin" onClick={() => openSignIn()} hidden={user === undefined}>
              <Icon name="user" /><span className="word">Sign in</span>
            </button>
          )}
          <button type="button" id="saved" aria-label="Saved images" onClick={() => openLibrary('saved')}>
            <Icon name="heart" /><span>Saved</span><b id="count" hidden={!saved.length}>{saved.length}</b>
          </button>
          <button type="button" className="yellow" id="downloads" aria-label="My downloads" onClick={() => openLibrary('downloads')}>
            <Icon name="download" /><span>My downloads</span>
          </button>
          <button type="button" id="hamb" aria-expanded={navOpen} aria-label="Toggle navigation" onClick={() => setNavOpen((o) => !o)}>
            <Icon name="menu" />
          </button>
        </div>
      </div>
    </header>
  );
}
