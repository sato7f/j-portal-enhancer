# JAIST Portal Enhancer

JAIST の学務ポータル（`gakumu-web.jaist.ac.jp/portal`）を見やすくする [Tampermonkey](https://www.tampermonkey.net/) ユーザースクリプトです。

- カレンダー・ナビゲーションバー・時間割の表示を整える
- カレンダーのイベントをクリックすると、その科目のシラバスを新しいタブで開く

> **対応サイト**: `https://gakumu-web.jaist.ac.jp/portal/*`

## 機能

| 機能 | 内容 |
| --- | --- |
| ナビゲーションバー整形 | メニューの英語テキストを除去し、アイコンと重ならないよう余白を自動調整 |
| カレンダー見やすさ改善 | 配色・余白の調整、イベントに時間帯（`9:00〜` など）を表示、休講は赤系＋「休講」バッジで強調 |
| 「前」「次」ボタン整形 | カレンダーの移動ボタンの矢印を見やすく |
| 時間割の時間帯表示 | 時間割ページの限数ヘッダーに時間帯を併記 |
| シラバス自動リンク | カレンダーのイベントをクリックすると、科目コードから該当シラバスを新しいタブで開く |
| 自己診断 | ポータル側の改修で機能が壊れた場合、コンソールに警告を出す（画面には何も表示しません） |

## インストール

1. ブラウザに [Tampermonkey](https://www.tampermonkey.net/) を入れる
2. 下のリンクを開くと、Tampermonkey のインストール画面が出ます

   **▶ [script.user.js をインストール](https://raw.githubusercontent.com/sato7f/j-portal-enhancer/main/script.user.js)**

インストール後は `@version` が上がるたびに Tampermonkey が自動で更新します。

## 設定（機能ごとの ON/OFF）

使いたくない機能だけ止められます。Tampermonkey のエディタでスクリプトを開き、先頭付近の `CONFIG` を編集してください。

```js
const CONFIG = {
    navbar:        true,  // ナビゲーションバーの整形
    calendar:      true,  // カレンダーの見た目改善＋時間帯バッジ＋休講表示
    calendarNav:   true,  // カレンダーの「前」「次」ボタンの整形
    timetable:     true,  // 時間割ページの限数ヘッダーに時間帯を表示
    syllabusLink:  true,  // イベントクリックでシラバスを開く
    healthCheck:   true,  // 自己診断（コンソールに警告）
};
```

止めたい機能を `false` にするだけです。見た目（CSS）と動作（JS）はまとめて切り替わります。

## デバッグ（コンソール）

ポータルのページでブラウザの開発者ツールのコンソールを開き、次を実行できます。出力はすべてコンソールにのみ表示されます。

```js
jaistPortalDebug.help()      // 使い方を表示
jaistPortalDebug.check()     // いま実際に検知される問題を診断
jaistPortalDebug.messages()  // 診断で出しうる警告メッセージの一覧
jaistPortalDebug.config()    // 現在の機能 ON/OFF 設定
```

## 動かなくなったら

ポータル側のページ構造が変わると、機能が動かなくなることがあります。その場合はコンソールに `[JAIST Portal Enhancer] [要確認] ...` のような警告が出ます。`jaistPortalDebug.check()` で状況を確認できます。修正版が出れば自動更新で届きます。

## ライセンス

[MIT](LICENSE)
