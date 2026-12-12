// La cancha vista desde arriba, con tantos jugadores por equipo como el tipo de cancha
const EQUIPO = {
  futbol5: [[12, 50], [34, 26], [34, 74], [56, 38], [56, 62]],
  futbol7: [[12, 50], [30, 22], [30, 50], [30, 78], [54, 30], [54, 70], [64, 50]],
  futbol8: [[12, 50], [28, 22], [28, 50], [28, 78], [48, 22], [48, 50], [48, 78], [66, 50]],
};

export default function MiniCancha({ tipo }) {
  const jugadores = EQUIPO[tipo] || EQUIPO.futbol5;
  return (
    <svg className="mini-cancha" viewBox="0 0 160 100" role="img" aria-label="Dibujo de la cancha" preserveAspectRatio="xMidYMid meet">
      <g fill="none" stroke="#2347f0" strokeWidth="1.6">
        <rect x="3" y="3" width="154" height="94" rx="3" />
        <line x1="80" y1="3" x2="80" y2="97" />
        <circle cx="80" cy="50" r="14" />
        <rect x="3" y="28" width="20" height="44" />
        <rect x="137" y="28" width="20" height="44" />
      </g>
      {jugadores.map(([x, y], i) => (
        <circle key={`a${i}`} cx={x} cy={y} r="4.2" fill="#ff5b1f" stroke="#0a1030" strokeWidth="1.2" />
      ))}
      {jugadores.map(([x, y], i) => (
        <circle key={`b${i}`} cx={160 - x} cy={y} r="4.2" fill="#14267f" stroke="#0a1030" strokeWidth="1.2" />
      ))}
    </svg>
  );
}
