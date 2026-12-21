import "./AnimatedLogo.css";

export default function AnimatedLogo({ playAnimation = true }) {
  return (
    <span
      className={`logo${playAnimation ? " logo-animated" : ""}`}
      role="img"
      aria-label="The Adorable Woof"
    >
      <span className="tail-wrap">
        <img className="tail" src="/assets/brand-tail.png" alt="" />
      </span>
      <img className="dog" src="/assets/brand-dog.png" alt="" />
      <img className="leash" src="/assets/brand-leash.png" alt="" />
      <img className="text" src="/assets/brand-text.png" alt="" />
    </span>
  );
}
