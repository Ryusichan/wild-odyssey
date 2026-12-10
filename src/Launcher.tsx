import './home.css'

type Pick = 'grizzly' | 'penguin'
const img = (n: string) => `${import.meta.env.BASE_URL}home/${n}.webp`

/**
 * 첫 화면 (게임 고르기). 사용자가 만든 시안 그림(assets-src/home-reference.png)을 그대로 쓴다.
 * - 세로 화면: 시안 전체를 한 장으로 보여 주고, 카드 자리에 투명한 버튼을 올린다.
 * - 가로 화면: 시안에서 잘라 낸 로고와 카드 두 장을 나란히 놓는다.
 */
export function Launcher({ go }: { go: (p: Pick) => void }) {
  return (
    <div className="home" style={{ backgroundImage: `url(${img('blur')})` }}>
      <div className="home-tall">
        <img src={img('full')} alt="WILD ODYSSEY — 동물이 되어 살아 보는 두 개의 작은 3D 모험" draggable={false} />
        <button className="hot g" onClick={() => go('grizzly')} aria-label="GRIZZLY 플레이" />
        <button className="hot p" onClick={() => go('penguin')} aria-label="PENGUIN ODYSSEY 플레이" />
      </div>
      <div className="home-wide">
        <img className="head" src={img('head')} alt="WILD ODYSSEY" draggable={false} />
        <div className="cards">
          <button onClick={() => go('grizzly')} aria-label="GRIZZLY 플레이"><img src={img('grizzly')} alt="" draggable={false} /></button>
          <button onClick={() => go('penguin')} aria-label="PENGUIN ODYSSEY 플레이"><img src={img('penguin')} alt="" draggable={false} /></button>
        </div>
      </div>
    </div>
  )
}
