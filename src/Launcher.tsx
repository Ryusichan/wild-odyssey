import './home.css'

type Pick = 'grizzly' | 'penguin'

const Pine = ({ x, y, s = 1, dark = false }: { x: number; y: number; s?: number; dark?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-5" y="38" width="10" height="20" fill="#7a4a26" />
    <path d="M0-46 26 0H-26Z" fill={dark ? '#2f7a3a' : '#4fae45'} />
    <path d="M0-24 32 26H-32Z" fill={dark ? '#286b33' : '#3f9a3c'} />
    <path d="M0 0 38 48H-38Z" fill={dark ? '#225c2c' : '#358534'} />
    <path d="M0-46 26 0H0Z M0-24 32 26H0Z M0 0 38 48H0Z" fill="#000" opacity=".1" />
  </g>
)

/** 첫 화면의 배경: 하늘, 산, 숲, 아래쪽은 얼음 바다 */
function Backdrop() {
  return (
    <svg className="home-bg" viewBox="0 0 800 1400" preserveAspectRatio="xMidYMin slice" aria-hidden>
      <defs>
        <linearGradient id="hb-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7cc8f5" /><stop offset=".3" stopColor="#bfe8f7" /><stop offset=".55" stopColor="#3f8f7c" /><stop offset=".8" stopColor="#3f8fc9" /><stop offset="1" stopColor="#2a6fb0" />
        </linearGradient>
      </defs>
      <rect width="800" height="1400" fill="url(#hb-sky)" />
      <g fill="#fff" opacity=".9">
        <ellipse cx="640" cy="70" rx="70" ry="22" /><ellipse cx="690" cy="56" rx="46" ry="22" /><ellipse cx="120" cy="120" rx="54" ry="16" />
      </g>
      <path d="M0 330 130 170 230 290 380 120 520 300 640 190 800 340V520H0Z" fill="#8fb7d8" />
      <path d="M380 120 420 170 395 165 380 185 362 160 340 172Z M130 170 158 204 132 198 112 214Z M640 190 668 226 642 220 622 236Z" fill="#fff" />
      <path d="M0 420 160 330 300 400 470 320 640 410 800 350V620H0Z" fill="#4c9a62" />
      <Pine x={40} y={300} s={2.6} dark /><Pine x={770} y={330} s={2.4} dark />
      <Pine x={120} y={420} s={1.5} /><Pine x={700} y={440} s={1.6} /><Pine x={10} y={520} s={1.8} /><Pine x={790} y={540} s={1.7} />
      <g fill="#eaf6fd">
        <path d="M-20 1290 120 1270 300 1296 280 1330 40 1340Z" /><path d="M560 1250 700 1236 820 1262 800 1296 600 1290Z" /><path d="M330 1350 420 1342 470 1362 400 1376Z" /><path d="M620 1350 760 1340 790 1372 660 1384Z" />
      </g>
      <g fill="#9fd2ee" opacity=".8">
        <path d="M40 1340 280 1330 270 1346 60 1356Z" /><path d="M600 1290 800 1296 790 1310 612 1304Z" />
      </g>
    </svg>
  )
}

function Logo() {
  return (
    <svg className="home-logo" viewBox="0 0 520 250" role="img" aria-label="WILD ODYSSEY">
      <Pine x={96} y={78} s={0.9} /><Pine x={424} y={78} s={0.9} />
      <path d="M190 70 260 4 330 70Z" fill="#8b8f9c" /><path d="M260 4 286 30 266 26 256 40 240 24Z" fill="#fff" />
      <path d="M70 92Q70 60 110 60H410Q450 60 450 92L462 110Q500 116 500 156V192Q500 232 456 232H64Q20 232 20 192V156Q20 116 58 110Z" fill="#6b3d1e" />
      <path d="M82 96Q82 72 112 72H408Q438 72 438 96L448 120Q488 124 488 158V190Q488 220 454 220H66Q32 220 32 190V158Q32 124 72 120Z" fill="#a8672f" />
      <path d="M60 150H470M50 186H476M100 96H420" stroke="#8d5325" strokeWidth="4" strokeLinecap="round" opacity=".7" />
      <g fontFamily="'Lilita One','Jua',sans-serif" textAnchor="middle" paintOrder="stroke fill" strokeLinejoin="round">
        <text x="260" y="128" fontSize="74" fill="#fff6dc" stroke="#5a3216" strokeWidth="12" letterSpacing="3">WILD</text>
        <text x="260" y="206" fontSize="80" fill="#ffc533" stroke="#5a3216" strokeWidth="13" letterSpacing="2">ODYSSEY</text>
        <text x="260" y="203" fontSize="80" fill="#ffe27a" letterSpacing="2" style={{ clipPath: 'inset(0 0 52% 0)' }}>ODYSSEY</text>
      </g>
    </svg>
  )
}

/** 카드 속 곰 */
function BearArt() {
  return (
    <svg viewBox="0 0 300 340" aria-hidden>
      <path d="M40 340Q30 220 110 190H220Q300 220 290 340Z" fill="#8a5630" />
      <path d="M170 190H220Q300 220 290 340H200Z" fill="#7a4a28" />
      <circle cx="72" cy="78" r="34" fill="#8a5630" /><circle cx="72" cy="80" r="19" fill="#c88a5a" />
      <circle cx="232" cy="78" r="34" fill="#7a4a28" /><circle cx="232" cy="80" r="19" fill="#b97b4e" />
      <ellipse cx="152" cy="150" rx="106" ry="96" fill="#9a6238" />
      <path d="M152 54A106 96 0 0 1 152 246Z" fill="#8a5630" opacity=".7" />
      <ellipse cx="152" cy="186" rx="52" ry="42" fill="#f1d6a8" />
      <ellipse cx="152" cy="166" rx="19" ry="13" fill="#3a2418" /><ellipse cx="147" cy="162" rx="6" ry="3" fill="#fff" opacity=".6" />
      <path d="M152 178V192M132 196Q142 206 152 194Q162 206 172 196" fill="none" stroke="#3a2418" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="108" cy="136" r="13" fill="#221510" /><circle cx="196" cy="136" r="13" fill="#221510" />
      <circle cx="104" cy="131" r="4.5" fill="#fff" /><circle cx="192" cy="131" r="4.5" fill="#fff" />
      <path d="M0 340Q20 286 90 300 130 310 150 340Z" fill="#8f9aa0" /><path d="M10 322Q40 292 90 300 60 306 40 330Z" fill="#6fae4a" />
      {[[36, 268, 1], [62, 300, 0.7], [16, 296, 0.6]].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M0 8V44" stroke="#3f8a3a" strokeWidth="5" />
          {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-12" rx="8" ry="12" fill="#fff" transform={`rotate(${a})`} />)}
          <circle r="7" fill="#ffc533" />
        </g>
      ))}
    </svg>
  )
}

/** 카드 속 펭귄 */
function PenguinArt() {
  return (
    <svg viewBox="0 0 300 340" aria-hidden>
      <path d="M52 340Q20 90 150 70 280 90 250 340Z" fill="#2b3550" />
      <path d="M150 70Q280 90 250 340H190Z" fill="#232c44" />
      <path d="M40 220Q24 270 44 316 66 280 62 226Z" fill="#232c44" />
      <path d="M86 340Q70 150 150 138 236 150 222 340Z" fill="#fff" />
      <path d="M170 142Q236 160 222 340H190Z" fill="#e3eef8" />
      <ellipse cx="168" cy="140" rx="62" ry="52" fill="#fff" />
      <ellipse cx="92" cy="150" rx="20" ry="34" fill="#ffab2e" />
      <circle cx="170" cy="126" r="13" fill="#1b2233" /><circle cx="166" cy="121" r="4.5" fill="#fff" />
      <path d="M196 144Q250 148 270 164 240 184 200 172Z" fill="#ff9a1f" /><path d="M200 162Q240 166 270 164 240 184 200 172Z" fill="#e97f10" />
      <path d="M0 340V292Q60 262 130 296 200 322 300 300V340Z" fill="#f4fafe" /><path d="M0 340V316Q80 296 150 320 220 336 300 322V340Z" fill="#d8ebf7" />
    </svg>
  )
}

export function Launcher({ go }: { go: (p: Pick) => void }) {
  return (
    <div className="home">
      <Backdrop />
      <div className="home-in">
        <Logo />
        <p className="home-lead"><i>✦</i>동물이 되어 살아 보는 두 개의 작은 3D 모험<i>✦</i></p>
        <div className="home-cards">
          <button className="hcard forest" onClick={() => go('grizzly')}>
            <svg className="hcard-bg" viewBox="0 0 600 340" preserveAspectRatio="xMidYMid slice" aria-hidden>
              <path d="M0 150Q150 60 300 130 450 70 600 140V340H0Z" fill="#3f8a3f" opacity=".55" />
              <Pine x={470} y={120} s={1.5} dark /><Pine x={560} y={170} s={1.9} dark /><Pine x={380} y={110} s={1.1} dark />
              <path d="M470 340Q500 286 560 296 600 304 600 340Z" fill="#8f9aa0" />
            </svg>
            <div className="hcard-art"><BearArt /></div>
            <div className="hcard-txt">
              <small>🌿 01 · 성장 어드벤처</small>
              <h2>GRIZZLY</h2>
              <p>작은 새끼 곰으로 태어나 엄마에게 숲을 배우고, 첫 겨울잠을 지나 몸이 자란다. 같은 숲이 전혀 다르게 느껴진다.</p>
              <span className="hgo">플레이 →</span>
            </div>
          </button>
          <button className="hcard ice" onClick={() => go('penguin')}>
            <svg className="hcard-bg" viewBox="0 0 600 340" preserveAspectRatio="xMidYMid slice" aria-hidden>
              <path d="M0 70 60 20 130 60 150 200H0Z" fill="#d6ecfa" /><path d="M60 20 130 60 150 200 90 120Z" fill="#a9d4ee" />
              <path d="M470 110 520 50 570 96 600 80V220H450Z" fill="#d6ecfa" /><path d="M520 50 570 96 560 220 530 130Z" fill="#a9d4ee" />
              <path d="M420 300 520 290 580 306 540 322 440 320Z M330 326 390 322 410 334 350 340Z" fill="#f4fafe" />
            </svg>
            <div className="hcard-art"><PenguinArt /></div>
            <div className="hcard-txt">
              <small>❄ 02 · 무리 생존 어드벤처</small>
              <h2>PENGUIN<br />ODYSSEY</h2>
              <p>혼자 남은 어린 펭귄. 울음소리로 흩어진 동료를 찾고, 무리를 이끌어 다섯 개의 바다와 얼음을 건넌다.</p>
              <span className="hgo">플레이 →</span>
            </div>
          </button>
        </div>
        <p className="home-foot">PC: 키보드 + 마우스 · 태블릿/휴대폰: 가로 화면 + 터치</p>
      </div>
    </div>
  )
}
