import "./navbar.css";
import Logo from "./Logo.jsx";

export default function Navbar({ started }) {
  return (
    <header className="navbar">
      <a href="#top" className="logo" aria-label="TongueTrek, back to top"><Logo /></a>
      <nav aria-label="Sections" data-started={started}>
        <a href="#top" className="home">Globe</a>
        {started && <a href="#places">Your places</a>}
        {started && <a href="#learn">Learn next</a>}
        <a href="#about">About</a>
      </nav>
    </header>
  );
}
