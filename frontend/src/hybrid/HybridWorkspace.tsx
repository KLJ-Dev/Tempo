import { useLayoutEffect } from 'react';
import { mountEditor } from './editor.js';
import type { WorkspaceData } from './workspaceApi.js';
import logo from './logo.webp';
import './editor.css';
import './flow.css';
import './chapterHome.css';

export default function HybridWorkspace({ accountEmail = '', onLogout = null, workspaceData }: { accountEmail?: string; onLogout?: (() => Promise<void>) | null; workspaceData?: WorkspaceData }) {
  useLayoutEffect(() => mountEditor(accountEmail, onLogout, workspaceData), [accountEmail, onLogout, workspaceData]);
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
          <button id="johnny" type="button" className="jump johnnyTrigger" data-act="johnny" aria-label="Johnny, 비활성화 상태" aria-expanded="false" aria-controls="pop" title="Johnny · 비활성화 상태">
            <span className="johnnyAvatar" data-i="bot" aria-hidden="true"></span>
            <span>Johnny</span>
            <span className="johnnyStatus" data-state="inactive" aria-hidden="true"></span>
          </button>
          <details id="flowGroup" className="railGroup" open>
            <summary><span>Flow</span><span data-i="next" aria-hidden="true"></span></summary>
            <nav id="mainnav" aria-label="Flow"></nav>
            <section id="short">
              <div id="favoriteHead" className="explorerTreeRow explorerRoot"></div>
              <div id="links"></div>
            </section>
          </details>
          <details id="socialGroup" className="railGroup" open>
            <summary><span>Social</span><span data-i="next" aria-hidden="true"></span></summary>
            <nav id="socialnav" aria-label="Social"></nav>
          </details>
          <div className="railFoot">
            <div id="saved" role="status"></div>
            <button id="account" className="jump" data-act="account" title="계정 메뉴" aria-label="계정 메뉴" aria-expanded="false">
              <span className="accountAvatar" aria-hidden="true">T</span><span>내 계정</span>
            </button>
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
            <div className="chapterPath" aria-label="현재 위치">
              <span className="pathBrand">Tempo</span><span data-i="next" aria-hidden="true"></span><h1 id="chapterName"></h1>
            </div>
          </div>
          <div className="barR">
            <div id="actionbar">
              <div id="addSpace"></div>
              <div id="viewActions" className="actions" role="group" aria-label="문서 작업"></div>
            </div>
          </div>
        </header>
        <main id="chapterHome" hidden></main>
        <dialog id="chapterDialog" aria-labelledby="newTitle"></dialog>
        <main id="workspace">
          <div id="editing">
            <section id="paper" className="m2" aria-label="기록 본문"></section>
          </div>

          <input type="file" accept="image/png,image/jpeg,image/webp" id="upload" hidden />
        </main>
      </div>
      <dialog id="exportDialog" aria-labelledby="exportDialogTitle" aria-describedby="exportDialogInfo">
        <div className="exportDialogHeader">
          <h2 id="exportDialogTitle">내보내기</h2>
          <button id="exportDialogClose" type="button" className="icon" aria-label="닫기">
            <span data-i="close" aria-hidden="true"></span>
          </button>
        </div>
        <p id="exportDialogInfo">내보내기 기능은 준비 중입니다.</p>
        <div className="exportOptions" role="group" aria-label="내보내기 형식">
          <button type="button" disabled><span data-i="table" aria-hidden="true"></span>Excel (.xlsx)</button>
          <button type="button" disabled><span data-i="code" aria-hidden="true"></span>HTML (.html)</button>
          <button type="button" disabled><span data-i="note" aria-hidden="true"></span>Notion</button>
        </div>
      </dialog>
      <div id="pop" hidden></div>
      <div id="explorerMenu" hidden></div>
      <div id="toast" role="status" aria-live="polite"></div>
      <div id="floating"></div>
    </>
  );
}

