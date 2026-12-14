import { useLayoutEffect } from 'react';
import { mountEditor } from './editor.js';
import logo from './logo.webp';
import './editor.css';
import './flow.css';
import './chapterHome.css';

export default function HybridWorkspace() {
  useLayoutEffect(mountEditor, []);
  return (
    <>
      <aside id="rail" aria-label="Tempo 메뉴">
        <div className="brand">
          <img alt="Tempo" src={logo} />
          <button
            data-act="rail"
            className="icon"
            aria-label="사이드바 접기"
            title="사이드바 접기"
            data-i="book"
          ></button>
        </div>

        <div className="railBody">
          <nav id="mainnav" aria-label="주 메뉴"></nav>
          <section id="short">
            <h2>바로가기</h2>
            <div id="links"></div>
          </section>
          <div className="railFoot">
            <div id="saved" role="status"></div>
          </div>
        </div>
      </aside>
      <div id="frame">
        <header id="bar">
          <div className="barL">
            <button
              id="showrail"
              className="icon"
              data-act="rail"
              title="사이드바 열기"
              aria-label="사이드바 열기"
              data-i="panel"
            ></button>
            <img alt="Tempo" className="miniLogo" src={logo} />
            <div className="crumb">
              <span data-i="book" className="book"></span>
              <span id="chapterName">나의 일상</span>
            </div>
          </div>
          <div className="barR">
            <button
              className="icon"
              data-act="undo"
              aria-label="실행 취소"
              title="실행 취소 (Ctrl+Z)"
              data-i="undo"
            ></button>
            <button
              className="icon redo"
              data-act="redo"
              aria-label="다시 실행"
              title="다시 실행 (Ctrl+Shift+Z)"
              data-i="redo"
            ></button>
            <span className="sep"></span>
            <button
              className="icon"
              data-act="guide"
              aria-label="사용 방법"
              title="사용 방법"
              data-i="help"
            ></button>
            <button id="account" data-act="account" title="계정 메뉴" aria-label="계정 메뉴">
              T
            </button>
          </div>
        </header>
        <main id="chapterHome" hidden></main>
        <dialog id="chapterDialog" aria-labelledby="newTitle"></dialog>
        <main id="workspace">
          <div id="actionbar">
            <span id="hint"></span>
            <div id="addSpace"></div>
            <div className="viewGroup" hidden role="group" aria-label="보기 선택">
              <button
                className="switchBtn"
                data-act="gui"
                aria-label="화면"
                title="화면 보기"
                aria-pressed="true"
              >
                <span data-i="grid"></span>
              </button>
              <button
                className="switchBtn"
                data-act="raw"
                aria-label="Markdown"
                title="Markdown 원문 보기"
                aria-pressed="false"
              >
                <span data-i="code"></span>
              </button>
            </div>

            <div id="viewActions" className="actions" role="group" aria-label="문서 작업"></div>
          </div>
          <div id="editing">
            <section id="paper" className="m2" aria-label="기록 본문"></section>
          </div>

          <input type="file" accept="image/png,image/jpeg,image/webp" id="upload" hidden />
        </main>
      </div>
      <div id="pop" hidden></div>
      <div id="toast" role="status" aria-live="polite"></div>
      <div id="floating"></div>
    </>
  );
}
