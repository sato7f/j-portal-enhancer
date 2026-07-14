// ==UserScript==
// @name         JAIST Portal Enhancer
// @namespace    https://gakumu-web.jaist.ac.jp/
// @version      1.0.0
// @description  JAISTポータルの見やすさ改善（カレンダー・ナビ・時間割）＋カレンダーのイベントをクリックでシラバスを新しいタブで開く
// @author       sato7f
// @license      MIT
// @match        https://gakumu-web.jaist.ac.jp/portal/*
// @grant        none
// @downloadURL  https://raw.githubusercontent.com/sato7f/j-portal-enhancer/main/script.user.js
// @updateURL    https://raw.githubusercontent.com/sato7f/j-portal-enhancer/main/script.user.js
// ==/UserScript==

(function () {
    'use strict';

    // ════════════════════════════════════════════════════════════
    //  設定：機能ごとの ON/OFF（ある程度わかる人向け）
    //  使いたくない機能を false にするだけで無効化できます。
    //  各機能の見た目(CSS)と動作(JS)はまとめて切り替わります。
    // ════════════════════════════════════════════════════════════
    const CONFIG = {
        navbar:        true,  // ナビゲーションバーの整形（英語テキスト除去＋アイコン分の余白調整）
        calendar:      true,  // カレンダーの見た目改善＋イベントへの時間帯バッジ＋休講表示
        calendarNav:   true,  // カレンダーの「前」「次」ボタンの整形（矢印を見やすく）
        timetable:     true,  // 時間割ページ：限数ヘッダーに時間帯(9:00〜など)を表示
        syllabusLink:  true,  // カレンダーのイベントをクリックでシラバスを新しいタブで開く
        healthCheck:   true,  // 自己診断：運営側のページ改修で機能が壊れたらコンソールに警告
    };

    // JAISTの時間割の時間帯
    const PERIODS = {
        1: { label: '1限', time: '9:00〜10:40' },
        2: { label: '2限', time: '10:50〜12:30' },
        3: { label: '3限', time: '13:30〜15:10' },
        4: { label: '4限', time: '15:20〜17:00' },
        5: { label: '5限', time: '17:10〜18:50' },
    };

    const SYLLABUS_BASE = 'https://syllabus.jaist.ac.jp/public/web/Syllabus/WebSyllabusSansho/UI/WSL_SyllabusSansho.aspx';

    // 診断で出しうる通知メッセージの一覧（実際の検知とデバッグ表示の両方が参照し、文言のズレを防ぐ）
    const DIAG = {
        navbar:    { critical: false, msg: 'ナビゲーションバー(.navbar-nav)が見つかりません。ポータルのレイアウトが変わった可能性があります。' },
        calendar:  { critical: true,  msg: 'カレンダーにイベントはありますが時間帯を表示できません。FullCalendarの構造(.fc-day-grid-event/.fc-title)が変わった可能性があります。' },
        timetable: { critical: true,  msg: '時間割ページで限数ヘッダーに時間帯を表示できません。表の構造(th)が変わった可能性があります。' },
        syllabus:  { critical: true,  msg: 'イベントをクリックしましたがシラバスを開けませんでした。ポータル側でtooltip/科目コードの構造が変わった可能性があります。' },
    };

    // 機能ごとにCSSを分割。CONFIG で有効な機能の分だけを結合して注入する。
    const CSS_BLOCKS = {
        navbar: `
/* ════════════════════════════════════════
   ナビゲーションバー
════════════════════════════════════════ */

/* li::before のアイコンが a タグのテキストに被るので、
   a タグに上パディングを追加してアイコン分だけ押し下げる  */
.navbar-nav > li {
    position: relative !important;
}

.navbar-nav > li > a {
    padding-top: 38px !important;  /* アイコン高さ分を確保 */
    padding-bottom: 6px !important;
    padding-left: 8px !important;
    padding-right: 8px !important;
    font-size: 13px !important;
    line-height: 1.2 !important;
    text-align: center !important;
    white-space: nowrap !important;
    display: block !important;
}

/* ドロップダウン内は通常表示 */
.navbar-nav .dropdown-menu a {
    padding: 6px 16px !important;
    font-size: 12px !important;
    white-space: nowrap !important;
    text-align: left !important;
}
`,

        calendar: `
/* ════════════════════════════════════════
   カレンダー
════════════════════════════════════════ */

.fc { font-size: 12px; }

.fc-day-header {
    padding: 6px 4px !important;
    font-size: 12px;
    font-weight: 600;
    color: #3c4858;
    background: #f7fcff;
    border-bottom: 2px solid #45c8f1 !important;
}

.fc-day-header.fc-today, th.fc-today {
    color: #fff !important;
    background: #45c8f1 !important;
}

.fc-day-grid .fc-row { min-height: 60px !important; }

td.fc-today {
    background: #fffde7 !important;
    box-shadow: inset 3px 0 0 #45c8f1;
}

.fc-day-grid-event {
    margin: 2px 2px !important;
    padding: 3px 5px !important;
    border-radius: 3px !important;
    border-left-width: 3px !important;
    border-top: none !important;
    border-right: none !important;
    border-bottom: none !important;
    white-space: normal !important;
    overflow: visible !important;
    font-size: 11px !important;
    line-height: 1.4 !important;
    cursor: pointer !important;
}

.fc-day-grid-event:not([style*="ff0000"]):not([style*="FF0000"]) {
    background: #e1f7fd !important;
    border-color: #45c8f1 !important;
    color: #0a7a9a !important;
}

.fc-day-grid-event[style*="ff0000"],
.fc-day-grid-event[style*="FF0000"] {
    background: #fff0f0 !important;
    border-color: #e53935 !important;
    color: #b71c1c !important;
}

.fc-day-grid-event .fc-title {
    white-space: normal !important;
    word-break: break-all !important;
    font-weight: 500 !important;
}

.fc-day-grid-event[style*="ff0000"] .fc-title::before,
.fc-day-grid-event[style*="FF0000"] .fc-title::before {
    content: "休講 ";
    display: inline-block;
    background: #e53935;
    color: #fff;
    font-size: 9px;
    font-weight: 700;
    padding: 1px 4px;
    border-radius: 2px;
    margin-right: 3px;
    vertical-align: middle;
    line-height: 1.5;
}

.fc-button { font-size: 12px !important; padding: 3px 8px !important; }

.fc-day-grid-event:hover {
    opacity: 0.85;
    box-shadow: 0 1px 4px rgba(0,0,0,0.15);
}

/* カレンダーイベント内の時間帯バッジ */
.fc-period-time {
    display: block;
    width: fit-content;
    font-size: 10px;
    font-weight: 600;
    line-height: 1.4;
    padding: 0 5px;
    margin-bottom: 3px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.65);
    letter-spacing: 0.02em;
}

/* 休講イベント内のバッジは赤系の背景に馴染ませる */
.fc-day-grid-event[style*="ff0000"] .fc-period-time,
.fc-day-grid-event[style*="FF0000"] .fc-period-time {
    background: rgba(255, 255, 255, 0.7);
}
`,

        calendarNav: `
/* ─── カレンダーの「前」「次」ボタン：矢印アイコンを見やすく ─── */
.fc-prev-button .fc-icon,
.fc-next-button .fc-icon {
    font-size: 16px !important;
}
`,

        timetable: `
/* ════════════════════════════════════════
   時間割（TimeTable ページ）
════════════════════════════════════════ */

/* 限数ヘッダーに時間帯を表示できるようにする */
.period-label {
    display: block;
    font-size: 13px;
    font-weight: 700;
    color: #0a7a9a;
}

.period-time {
    display: block;
    font-size: 10px;
    color: #666;
    margin-top: 2px;
    white-space: nowrap;
}
`,

    };

    // 有効な機能のCSSだけを結合して注入（自己診断はコンソール出力のみで、CSSは不要）
    const enabledCss = Object.keys(CSS_BLOCKS)
        .filter(key => CONFIG[key])
        .map(key => CSS_BLOCKS[key])
        .join('\n');
    if (enabledCss.trim()) {
        const style = document.createElement('style');
        style.textContent = enabledCss;
        (document.head || document.documentElement).appendChild(style);
    }


    // ════════════════════════════════════════
    // ナビゲーションバー処理
    // ════════════════════════════════════════

    // ナビの英語テキストを除去（アイコンとの重なりを最小化）
    function trimNavText() {
        document.querySelectorAll('.navbar-nav > li > a').forEach(a => {
            if (a.dataset.navTrimmed) return;
            a.dataset.navTrimmed = '1';
            [...a.childNodes].forEach(node => {
                if (node.nodeType !== Node.TEXT_NODE) return;
                const text = node.textContent;
                if (/[぀-鿿]/.test(text)) {
                    node.textContent = text.replace(/\s+[A-Za-z].*/u, '').trim();
                }
            });
        });
    }

    // アイコンの実際の高さをJSで計測してpadding-topを動的に設定
    function adjustNavPadding() {
        const firstLi = document.querySelector('.navbar-nav > li');
        if (!firstLi) return;
        const beforeStyles = window.getComputedStyle(firstLi, '::before');
        const beforeHeight = parseFloat(beforeStyles.height) || 0;
        const beforeTop    = parseFloat(beforeStyles.top) || 0;

        if (beforeHeight > 0) {
            const padTop = Math.ceil(beforeHeight + beforeTop + 4);
            document.querySelectorAll('.navbar-nav > li > a').forEach(a => {
                a.style.paddingTop = padTop + 'px';
            });
        }
    }


    // ════════════════════════════════════════
    // 時間割処理：限数ヘッダーに時間帯を追加
    // ════════════════════════════════════════

    function addTimesToHeaders() {
        // 時間割ページ以外では何もしない
        if (!/\/portal\/TimeTable/i.test(location.href)) return;

        document.querySelectorAll('th').forEach(th => {
            if (th.dataset.periodDone) return;

            const text = th.textContent.trim();
            const num = parseInt(text, 10);

            // 「1」「2」…だけのテキストの th を対象にする
            if (!isNaN(num) && PERIODS[num] && th.children.length === 0) {
                th.dataset.periodDone = '1';
                const { label, time } = PERIODS[num];
                th.innerHTML = `<span class="period-label">${label}</span><span class="period-time">${time}</span>`;
            }
        });
    }


    // ════════════════════════════════════════
    // カレンダー処理：イベントに時間帯を追加
    // ════════════════════════════════════════

    function addTimesToCalendarEvents() {
        document.querySelectorAll('.fc-day-grid-event .fc-title').forEach(titleEl => {
            if (titleEl.dataset.timeDone) return;

            const text = titleEl.textContent.trim();
            // タイトル先頭の限数を取得: "2 Ishikawa 計算機…" → 2
            const m = text.match(/^(\d+)\s/);
            if (!m) return;

            const num = parseInt(m[1], 10);
            if (!PERIODS[num]) return;

            titleEl.dataset.timeDone = '1';
            // 時間帯を小さく先頭に差し込む
            const badge = document.createElement('span');
            badge.className = 'fc-period-time';
            badge.textContent = PERIODS[num].time;
            titleEl.insertBefore(badge, titleEl.firstChild);
        });
    }


    // ════════════════════════════════════════
    // カレンダー処理：「前」「次」ボタンのテキストを除去
    // ════════════════════════════════════════

    function cleanNavButtons() {
        document.querySelectorAll('.fc-prev-button, .fc-next-button').forEach(btn => {
            if (btn.dataset.textCleaned) return;
            btn.dataset.textCleaned = '1';
            // 直下のテキストノード（「前」「次」）だけ削除。アイコン span は残す
            [...btn.childNodes].forEach(node => {
                if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
                    node.textContent = '';
                }
            });
        });
    }


    // ════════════════════════════════════════
    // シラバス自動リンク処理
    // ════════════════════════════════════════

    /**
     * fcSeg.event.tooltip のHTML文字列から科目コードと年度を取り出す。
     * tooltip例:
     *   <div id="tooltip"><ul>
     *     <li>2026年05月19日</li>
     *     <li>（科目名）</li>
     *     <li>コード：I2331000</li>
     *     ...
     *   </ul></div>
     */
    function parseTooltipHtml(html) {
        if (!html) return null;
        const tmp = document.createElement('div');
        tmp.innerHTML = html;

        // コード：XXXXXXX
        const codeEl = [...tmp.querySelectorAll('li')]
            .find(li => li.textContent.includes('コード'));
        if (!codeEl) return null;
        const codeMatch = codeEl.textContent.match(/コード[：:]\s*([A-Z][A-Z0-9]+)/);
        if (!codeMatch) return null;

        // 年度：先頭 li の "2026年..." から取得
        const dateEl = tmp.querySelector('li');
        const yearMatch = dateEl && dateEl.textContent.match(/(\d{4})年/);
        const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());

        return { jugyoCd: codeMatch[1], year };
    }

    function handleSyllabusClick(anchor) {
        const seg = window.jQuery && window.jQuery(anchor).data('fcSeg');
        const tooltipHtml = seg && seg.event && seg.event.tooltip;
        const parsed = parseTooltipHtml(tooltipHtml);

        if (parsed) {
            const { jugyoCd, year } = parsed;
            const url = `${SYLLABUS_BASE}?P1=${jugyoCd}&P2=${year}&P3=${year}0401`;
            console.log('[JAIST Portal Enhancer] シラバスを開く:', url);
            window.open(url, '_blank');
        } else {
            // クリックしたのにシラバスを開けない ＝ tooltip/科目コードの構造が
            // 変わった可能性。コンソールに警告を出す。
            warnOnce('[要確認] ' + DIAG.syllabus.msg);
        }
    }

    // root（追加されたノード or document）配下のイベント要素にだけ
    // クリックリスナーを付ける差分方式。DOM全体を毎回走査しないので、
    // カレンダー操作で大量にDOMが更新されても軽いまま動き続ける。
    function attachSyllabusListeners(root) {
        const sel = 'a.fc-event, a.fc-day-grid-event, a.fc-time-grid-event';
        const anchors = root.matches && root.matches(sel) ? [root]
            : [...(root.querySelectorAll ? root.querySelectorAll(sel) : [])];

        anchors.forEach(anchor => {
            if (anchor.dataset.syllabusHooked) return;
            anchor.dataset.syllabusHooked = '1';
            anchor.addEventListener('click', function () {
                handleSyllabusClick(this);
            });
        });
    }


    // ════════════════════════════════════════
    // 自己診断：運営側のページ改修で機能が壊れていないか監視
    //   壊れているサインを検知したら、コンソールに警告を出す。
    //   （同じ警告は1回だけ。画面には何も出さない）
    // ════════════════════════════════════════

    const _logged = new Set();
    function warnOnce(msg) {
        if (_logged.has(msg)) return;
        _logged.add(msg);
        console.warn('[JAIST Portal Enhancer] ' + msg);
    }

    function diagnostics() {
        const issues = []; // {critical:bool, msg}

        // (a) ナビゲーションバーの土台（navbar機能が有効なときだけ点検）
        if (CONFIG.navbar && !document.querySelector('.navbar-nav')) {
            issues.push(DIAG.navbar);
        }

        // (b) カレンダー：限数付き(1〜5)のイベントはあるのに時間帯バッジを
        //     1つも付けられない → FullCalendarのクラス名/タイトル構造が変わった可能性。
        //     判定条件は addTimesToCalendarEvents と同じ（先頭が有効な限数）にして誤検知を防ぐ。
        if (CONFIG.calendar) {
            const events = document.querySelectorAll('.fc-day-grid-event .fc-title');
            if (events.length) {
                const enhanced = document.querySelectorAll('.fc-day-grid-event .fc-title[data-time-done]');
                const anyPeriodEvent = [...events].some(el => {
                    const m = el.textContent.trim().match(/^(\d+)\s/);
                    return m && PERIODS[parseInt(m[1], 10)];
                });
                if (anyPeriodEvent && !enhanced.length) {
                    issues.push(DIAG.calendar);
                }
            }
        }

        // (c) 時間割ページ：限数ヘッダーを1つも加工できない → 表構造が変わった可能性
        if (CONFIG.timetable && /\/portal\/TimeTable/i.test(location.href)) {
            const anyPeriodHeader = [...document.querySelectorAll('th')].some(th => {
                const n = parseInt(th.textContent.trim(), 10);
                return !isNaN(n) && PERIODS[n];
            });
            const doneHeader = document.querySelector('th[data-period-done]');
            if (anyPeriodHeader && !doneHeader) {
                issues.push(DIAG.timetable);
            }
        }

        issues.forEach(i => warnOnce((i.critical ? '[要確認] ' : '') + i.msg));
        return issues;
    }


    // ════════════════════════════════════════
    // デバッグ用コンソールAPI（すべてコンソール出力のみ。画面には何も出しません）
    //   ブラウザのコンソールで  jaistPortalDebug.help()  と打つと使い方が出ます。
    // ════════════════════════════════════════

    const jaistPortalDebug = {
        // いま実際に検知される問題を診断してコンソールに表示
        check() {
            const issues = diagnostics();
            if (!issues.length) {
                console.log('%c[JAIST Portal Enhancer][DEBUG] 問題は検知されませんでした（すべて正常）', 'color:#2e7d32');
            } else {
                console.log('%c[JAIST Portal Enhancer][DEBUG] ' + issues.length + '件の問題を検知:', 'color:#b23');
                issues.forEach(i => console.log('  ' + (i.critical ? '⚠ [要確認] ' : 'ℹ ') + i.msg));
            }
            return issues;
        },
        // 診断で出しうる警告メッセージの一覧をコンソールに表示（実際に壊れていなくても確認できる）
        messages() {
            console.log('[JAIST Portal Enhancer][DEBUG] 診断で出しうる警告の一覧:');
            Object.keys(DIAG).forEach(k => {
                const d = DIAG[k];
                console.log('  ' + (d.critical ? '⚠ [要確認] ' : 'ℹ ') + `(${k}) ` + d.msg);
            });
            return DIAG;
        },
        // いまの機能ON/OFF設定を表示
        config() { console.log('[JAIST Portal Enhancer][DEBUG] CONFIG:', CONFIG); return CONFIG; },
        help() {
            console.log([
                '[JAIST Portal Enhancer] デバッグAPI（コンソールで実行・出力もコンソールのみ）',
                '  jaistPortalDebug.check()     … いま実際に検知される問題を診断して表示',
                '  jaistPortalDebug.messages()  … 診断で出しうる警告メッセージの一覧を表示',
                '  jaistPortalDebug.config()    … 機能ON/OFF設定を表示',
            ].join('\n'));
        },
    };
    // ページ側(コンソール)から呼べるように公開。Tampermonkeyのサンドボックス下でも
    // 見えるよう unsafeWindow があればそちらにも付ける（@grant none 時は window と同一）。
    try { window.jaistPortalDebug = jaistPortalDebug; } catch (e) {}
    try { if (typeof unsafeWindow !== 'undefined') unsafeWindow.jaistPortalDebug = jaistPortalDebug; } catch (e) {}


    // ════════════════════════════════════════
    // 初期化 + 動的生成への追従
    // ════════════════════════════════════════

    // 全体走査でよい見た目系の処理（dataset フラグで二重処理を防止）
    // 1つの処理が壊れても他が巻き込まれないよう、それぞれ try/catch で隔離する。
    function runAll() {
        if (CONFIG.navbar) {
            try { trimNavText(); }      catch (e) { console.warn('[JAIST Portal Enhancer] nav', e); }
            try { adjustNavPadding(); } catch (e) { console.warn('[JAIST Portal Enhancer] nav-pad', e); }
        }
        if (CONFIG.timetable) {
            try { addTimesToHeaders(); } catch (e) { console.warn('[JAIST Portal Enhancer] headers', e); }
        }
        if (CONFIG.calendar) {
            try { addTimesToCalendarEvents(); } catch (e) { console.warn('[JAIST Portal Enhancer] cal-events', e); }
        }
        if (CONFIG.calendarNav) {
            try { cleanNavButtons(); } catch (e) { console.warn('[JAIST Portal Enhancer] cal-nav', e); }
        }
    }

    // 診断は DOM の更新が落ち着いてから一度だけ走らせる（描画途中の誤検知を防ぐ）
    let _diagTimer = null;
    function scheduleDiagnostics() {
        if (_diagTimer) clearTimeout(_diagTimer);
        _diagTimer = setTimeout(() => {
            try { diagnostics(); } catch (e) { console.warn('[JAIST Portal Enhancer] diag', e); }
        }, 1500);
    }

    function init() {
        runAll();
        if (CONFIG.syllabusLink) attachSyllabusListeners(document);
        if (CONFIG.healthCheck) scheduleDiagnostics();

        new MutationObserver(mutations => {
            // 見た目系はまとめて全体を再チェック（冪等）
            runAll();
            // シラバスのリスナーは追加されたノードにだけ付ける（差分方式）
            if (CONFIG.syllabusLink) {
                for (const m of mutations)
                    for (const node of m.addedNodes)
                        if (node.nodeType === 1) attachSyllabusListeners(node);
            }
            // 変化が落ち着いたタイミングで診断（デバウンス）
            if (CONFIG.healthCheck) scheduleDiagnostics();
        }).observe(document.body, { childList: true, subtree: true });

        console.log('[JAIST Portal Enhancer] v1.0.0 起動 / 設定:', CONFIG);
    }

    document.readyState === 'loading'
        ? document.addEventListener('DOMContentLoaded', init)
        : init();
})();
