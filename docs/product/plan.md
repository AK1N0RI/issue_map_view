# プロダクト計画
作成日: 2027-01-01

採用は2件(F-01、F-02)、4切れ。実装の順は F-01-1 → F-01-2 → F-02-1 → F-02-2。着手の前に「確認事項」の1と2への回答が要る。

**読む前に:**
- 根拠の「確度: 高」は出典の条件を満たすという意味で、頻度や深刻さではない。企業の組み込み開発でどれだけ起きるかは、どの課題も分かっていない。
- 既存 issue の投票結果は、AI エージェントにペルソナを演じさせたもので、利用者の声ではない。採否の根拠には使っていない。
- 「使う頻度」は、機能の性質からの推定。利用データは無い。
- 「FA」は Failure Analysis の issue、「CM」は Countermeasure の issue を指す。
- 現状は commit `40b0696` の `spec.md` と `src/` で確認した。

## 採否
「現状」は、実装済み / 一部あり / なし。全体が実装済みの案は無かった。

| アイデア | 判断 | 理由 | 現状 / 既存 issue |
|---|---|---|---|
| I-01 範囲の宣言カード | 保留 | P-01 の「高」のうち、範囲や粒度の決めにくさは2組織で確認できるが、P-15 は1社の事例で、トラブルの具体例が無い。新しい種類の issue と書式が要る。範囲外の FA が実際に足されて手戻りになった例が分かれば採用できる | なし |
| I-02 観点カバレッジ表 | 保留 | P-10 は1社の事例。観点リストの中身が無く、マス埋めが目的になると P-01 を繰り返す。使える観点リストと、それで新しい故障モードが見つかった試行結果が要る | なし |
| I-03 未記入の検出 | **採用(F-02)** | ひな形が残った実例があり、レビュー準備のたびに使える。読み込み済みの本文だけで作れ、権限も増えない。弱さ: ひな形が残った実例は1プロジェクトだけで、P-09 も同じプロジェクトが出典 | 一部あり(点数の不備だけ)/ 関連 #16(closed) |
| I-04 分析対象の提案 | 保留 | P-11 には反証がある(改善が少ないのは設計が適切な証拠、東芝の成果)。フォルダーと FA の対応付けと、PR ごとの API 呼び出しが要る。I-19 の対応付けが実用になると分かってから見直す | なし |
| I-05 過去の不具合からヒント | 保留 | P-10 は1社の事例。語の一致では外れが多い。不具合を同じリポジトリの issue で管理し、ラベルで見分けている利用者がいるかを先に確かめる | なし |
| I-06 条件の組み合わせ | 保留 | P-10 は1社の事例。問いの質が条件の選び方に左右される。紙か表での試行で、新しい故障モードが見つかるかを先に確かめる | なし |
| I-07 原因の共有 | 保留 | P-02 は確度「中」で、当事者の声は1件。形式の追加とデータの移行が重い。spec の "cells display values parsed from each GitHub issue body" と矛盾する(原因の欄に別の issue の内容を出すため)。1つの原因を複数の FA で共有する実データの件数が要る | なし |
| I-08 故障の連鎖図 | 保留 | P-02 の当事者の声は1件、P-13 は「低」。連鎖の入力が利用者の負担になる。連鎖を FA に書いている実例が要る | なし |
| I-09 似た原因の検出 | 保留 | P-02 の当事者の声は1件。誤検出が多く、「別の原因」という答えの保存先も決まっていない。原因の重複と食い違いを含む実データが要る | なし |
| I-10 点数の根拠欄 | 保留 | P-03 の「高」は3件とも個人の見解で、役割が不明、実測データも無い。入力が増えて P-11 を悪化させうる。今も `7 (説明)` と書けるので、それで足りない例が要る | 一部あり(点数の後に説明を書ける) |
| I-11 発生度と不具合の照合 | 保留 | P-06 の根拠は厚いが、P-03 は個人の見解だけ。不具合に故障の番号を書く新しい手間が要る。不具合を GitHub で管理し、番号を書ける利用者がいると分かれば採用できる | なし |
| I-12 点数を伏せて付ける | 却下 | P-03 は個人の見解だけで、評価者間のばらつきのデータも無い。遠隔で値を伏せるには別のサーバーか暗号化が要る。`PRIVACY.md` は開発者のサーバーへ送信しないと約束している | なし |
| I-13 影響度と発生度のマトリクス | 保留 | P-04 の「高」は主張だけで、選び間違えた実例が無い。権限は増えず手間も中程度なので、RPN の低い高影響度の行を見落とした実例が1件でも出れば、先に軽い #13 から見直す | なし / 関連 #13(open) |
| I-14 AP の自動表示 | 保留 | P-04 は主張だけで、AP なら正しく選べる裏付けも無い。ハンドブックの表の権利も未確認。spec の2行目の見出しの一覧に AP は無く、列の追加には仕様の変更が要る。権利の確認と、AP を求める利用者の声が要る | なし |
| I-15 受容の記録 | 保留 | P-05 の「判断待ち」は実例があるが、受容済みと放置を取り違えた例は無い。P-04 は主張だけ。書式の追加と、誰が受容を決めるかの合意が要る。F-01 を使っても「No countermeasure」に受容済みの行が混ざって困ると分かれば採用できる | 一部あり(対策の無い行の絞り込みだけ) |
| I-16 次に何を待っているか | **採用(F-01、範囲を縮小)** | P-05 は eclipse-score と NeuroPulse の2系統で、対策や残項目が未完のまま残った実例がある。取得済みの issue と PR の状態だけで作れる。自動で決められない「再採点待ち」「判断待ち」「データ待ち」と段階の列は除く。弱さ: 進み具合が見えないせいで気づきにくいというのは推測。NeuroPulse の2件は AI 支援ありの記録。spec との関係は F-01 に引用した | 一部あり(No countermeasure、No PR)/ #15(open)、関連 #21(open) |
| I-17 完了時の再採点 | 保留 | 再採点の未了を示す出典は NeuroPulse の1件で、AI 支援あり。見込みと確かめた値を分ける書式の合意が先(確認事項の5)。F-01 で、マージ済みの行は見つけられるようになる | なし / 関連 #20(open) |
| I-18 CM の一括下書き | 却下 | FA の行から1件ずつ作れる。差はまとめて処理できる点だけで、中身の薄い CM を増やす恐れがある。担当者や期限の欠落が原因だという実例も無い | 一部あり(行の Create new)/ 関連 #21(open) |
| I-19 PR 画面に影響を受ける FA | 保留(次の第1候補) | P-06 は一次資料と実例があり、根拠が最も厚い。一方、P-07 には反証がある(リンクを「とても役立つ」としたのは14人中3人)。パスの登録と維持、PR ごとの API 呼び出し、GitHub の画面への追従が重い。確認事項の4の試行で、対応付けが役立つと分かれば採用する | なし |
| I-20 基準版と差分 | 保留 | P-08 は確度「中」で、直接の声は FMEDA の1件。S/O/D でも困るというのは推測。リポジトリに保存するなら Contents の書き込み権限が増える。spec が求める権限は "Issues: Read and write permission" なので、PAT の扱いも変わる。監査で前回との差分を求められた実例が要る | なし |
| I-21 点数変更の承認 | 保留 | P-08 の S/O/D への当てはめは推測。本文を直接直せば承認を避けられるので、強制できない。S/O/D の無断変更で困った実例が要る | なし |
| I-22 点数ごとの変更履歴 | 保留 | P-08 の S/O/D への当てはめは推測。本文の編集履歴を今の PAT で取れるかも未確認。履歴を取れることと、GitHub の編集履歴や引き出しでは足りない例が要る | 一部あり(引き出しの Change history) |
| I-23 要求とテストの列 | 保留 | P-07 には反証があり、列を足しても使われるとは限らない。Checks か Actions の読み取り権限が増える。spec の見出しの一覧にも無い。利用者が要求 ID とテストのリンクを使っている実例が要る | なし |
| I-24 リンク候補の提案 | 保留 | P-07 の反証に答えていない。spec の "Ignore unrelated `#<number>` mentions" との区別も要る。正式なリンクの書き漏れがどれだけあるかを、実リポジトリで数えてから見直す | 一部あり(Link の引き出しで手動)/ 関連 #18(open) |
| I-25 様式の書き出し | 保留 | P-09 は1プロジェクト、P-14 は「低」。P-12 の「設計の判断に使われない」は書き出しでは解けない。顧客ごとの様式も不明。書き出しを求める利用者が1人でも確認できれば、小さく作れる #14(CSV)から採用する | なし / #14(open、CSV だけ) |
| I-26 少しずつ回す点検 | 保留 | P-06 の根拠は厚いが、普段の点検で監査前の作業が減るというのは推測。中身を見ずに「今も正しい」を押せ、確認日の書式も要る。F-01 と F-02 が定期的に使われると分かってから見直す | なし |
| I-27 成果メモ | 却下 | P-11 には反証がある(改善が少ないのは設計が適切な証拠、東芝の成果)。時間と「新しい気づき」は自己申告で、件数の水増しを招く。故障の検討や対策は進まない | なし |
| I-28 似た製品の引き継ぎ | 保留 | P-13 は「低」、P-11 には反証がある。複数のリポジトリを読む PAT が要り、spec の "permission for the target repository" と合わない。派生品で FMEA を作り直している利用者の実例が要る | なし / 関連 #19(open、同じリポジトリ内の複製) |
| I-29 設計案の比較 | 保留 | P-12 の根拠には2004〜2005年の投稿と記事を含む。採用前の案の FA を分ける仕組みが要る。設計の議論を GitHub で行い、FMEA を並べたい利用者がいるかを先に確かめる | なし |
| I-30 部品別・製品別の表示 | 保留 | P-13 だけが根拠で、確度「低」(利害がありうる1人の、正式版より前の主張)。正式版でも部品ごとの負担が生じること、1つのデータから作った表が認められることが分かれば採用できる | なし |
| I-31 Excel から取り込み | 保留 | P-14 だけが根拠で、確度「低」(ベンダーの宣伝だけ)。Excel の移行で導入を諦めた利用者の声が要る。一括作成の制限と通知も問題になる | なし |
| I-32 セルの直接編集 | 保留 | P-14 だけが根拠で、確度「低」。点数を気軽に変えられるので P-08 を悪化させうる。同時編集の対策も重い。引き出しでの編集が導入や更新の妨げになっているという利用者の声が要る | 一部あり(引き出しで本文を編集)/ 関連 #17(open) |
| I-33 範囲の合意記録 | 保留 | P-15 は1社の事例で、トラブルの具体例が無い。I-01 が前提。範囲の食い違いが起きた実例が要る | なし |
| I-34 範囲外の不具合の一覧 | 保留 | P-15 は1社の事例。I-01 と、不具合への要素名の記入が前提。その2つが実際に行われると分かれば見直せる | なし |

## F-01 未完了の対策が見える
- 根拠: P-05(確度: 高)、P-09(確度: 中)、I-16
  - 出典: [baselibs PR #847](https://github.com/eclipse-score/baselibs/pull/847)、[persistency PR #551](https://github.com/eclipse-score/persistency/pull/551)、[NeuroPulse issue #467](https://github.com/stevehickman/NeuroPulse/issues/467)
  - 弱さ: 出典が示すのは、対策が未完で FMEA を確定できない事実まで。表に状態が無いことが原因だとは示していない。
- 利用者の目的: レビュー担当と開発者が、FMEA を確定する前に、対策が終わっていない行を表だけで見つけたい
- 成功の見方: 実際のリポジトリで審査前に使い、表で挙げた未完了の対策が、issue と PR を1件ずつ開いて調べた結果と一致する。拡張は利用状況を集めないので、人が確かめる
- 対象外:
  - 段階を示す列、「再採点待ち」「判断待ち」「データ待ち」、対策が有効かどうかの判定
  - 担当者と期限の表示(#21)、検証結果の記録(#20)
  - issue の開閉を表から行う操作
  - 5分間の issue のキャッシュの変更。GitHub 側で閉じた直後は、古い状態が最大5分残る

### spec.md の変更案
現在の記述との関係:
- "Countermeasure rows display the issue number and fields from the `countermeasure` section. Do not display Status, Owner, or Deadline fields." は、広く読むと状態の表示と矛盾する。本文の項目を出さない決まりは残し、GitHub の状態は別物だと明記する(確認事項の1)。
- "Filter rows above the table by keyword and by "No countermeasure", "No PR", and "Rating problems"." は条件を3つに限っているので、書き換える。

F-01-1 で変更する文:
- 「Issue Map」の "Display each issue number as a link." で始まる項目の後に、次を追加する。
  > * Display the GitHub state as text below each issue and PR number. Issues show "Open", "Closed", "Closed (not planned)", or "Closed (duplicate)"; PRs show "Open", "Draft", "Merged", or "Closed". Use the loaded data without additional requests. If the state is missing or unknown, display no state.
- 「Countermeasures」の最初の項目を、次に置き換える。
  > * Countermeasure rows display the issue number, its GitHub state, and fields from the `countermeasure` section. Do not display Status, Owner, or Deadline fields from the issue body.

F-01-2 で変更する文(「RPN and filters」):
- 条件の一覧を "No countermeasure", "Unfinished countermeasure", "No PR", and "Rating problems" に置き換える。同じ項目のほかの文は変えない。
- "Rating problems" の項目の前に、次を追加する。
  > * "Unfinished countermeasure" matches a row whose Countermeasure issue is not closed as completed: it is open, closed as not planned or duplicate, or has no readable state. A closed issue without a reason counts as completed. Rows without a Countermeasure do not match. PR states do not affect this condition.

### F-01-1 番号の下に issue と PR の状態を出す
- 先行: なし
- 既存 issue: #15(同じ内容。閉じた理由の表示と spec の変更案を足す)
- 作るもの: 表を開くと、FA、CM、PR の番号の下に GitHub の状態が文字で出る。PR を1件ずつ開かずに、マージ済みか、閉じただけかを区別できる
- 受け入れ条件:
  - [ ] issue は `state` と `state_reason` から決める。open は理由によらず「Open」、closed は `not_planned` なら「Closed (not planned)」、`duplicate` なら「Closed (duplicate)」、それ以外の理由や理由なしは「Closed」と出す
  - [ ] PR は次の順に決める。`merged_at` があれば「Merged」、`state` が closed なら「Closed」、open で `draft` が true なら「Draft」、open なら「Open」
  - [ ] `state` が無い、または知らない値なら、状態を出さない。番号とほかのセルは通常どおり出し、エラーにしない。PR に `merged_at` があれば、`state` が無くても「Merged」と出す
  - [ ] 状態を色だけで示さない。番号のリンクの文字と動作、列の幅100px は変えない
  - [ ] GitHub API の呼び出し回数は増えない。issue が数百件あっても同じ
  - [ ] PR の一覧を取得できないとき、FA と CM の状態は出る
  - [ ] 引き出しで issue を編集した後、または Link で PR を関連付けた後も、対象の行に状態が出る
  - [ ] キーワードの絞り込みの対象に、状態の文字を加えない
  - [ ] module テスト: 上の全状態、値なし、未知の値を、`src/lib/issue-map.js` の純粋関数で確かめる
  - [ ] e2e テスト: FA が Open、CM が Closed (not planned)、PR が Merged の行に、それぞれの文字が出る。既存の「removed Countermeasure fields are not displayed」も通る
  - [ ] `spec.md` に F-01-1 の変更案を反映する

### F-01-2 未完了の対策で絞り込む
- 先行: F-01-1
- 作るもの: 絞り込みに「Unfinished countermeasure」が加わる。選ぶと、対策が完了として閉じられていない行だけが残り、件数も分かる
- 受け入れ条件:
  - [ ] 条件は「No countermeasure」「Unfinished countermeasure」「No PR」「Rating problems」の順に並び、それぞれに件数が出る
  - [ ] CM が open、`not_planned` か `duplicate` で closed、または `state` が無いか未知の行に一致する
  - [ ] CM が closed で、理由が `completed`、無い、または上記以外の行には一致しない
  - [ ] CM の無い行には一致しない。FA の無い単独の CM の行には、同じ規則を当てる
  - [ ] PR が「Merged」でも、CM が open なら一致する。PR が未マージでも、CM が完了で閉じていれば一致しない
  - [ ] 件数は、今のほかの条件と同じく行数で数える。同じ CM が2行に出れば2と数える
  - [ ] ほかの条件やキーワードとは AND で組み合わさる。表が更新されても選択は残る
  - [ ] PR の一覧を取得できないときも使える。無効になるのは今と同じ「No PR」だけ
  - [ ] 一致が0件なら、今と同じ「No rows match the filters.」を出す。数百行でも追加の API 呼び出しをしない
  - [ ] module テスト: 上の一致・不一致、CM なし、重複した行、AND を確かめる
  - [ ] e2e テスト: 「the repository has rows to review before a design review」の CM #10 を open、#11 を completed で closed にする。絞り込みの表示は「No countermeasure (1), Unfinished countermeasure (1), No PR (3), Rating problems (2)」、選んだ後の FA は「#2」だけになる。PR の取得に失敗する既存シナリオの期待値も更新する
  - [ ] `spec.md` に F-01-2 の変更案を反映する

## F-02 未記入の項目が見える
- 根拠: P-01(確度: 高)、P-09(確度: 中)、I-03
  - 出典: [lifecycle PR #984](https://github.com/eclipse-score/lifecycle/pull/984)、[lifecycle issue #1179](https://github.com/eclipse-score/lifecycle/issues/1179)、[persistency PR #551](https://github.com/eclipse-score/persistency/pull/551)
  - 弱さ: ひな形が残った実例は1プロジェクトだけ。P-01 のもう1つの組織が示すのは粒度の決めにくさで、F-02 では解けない。
- 利用者の目的: FMEA の作成者が、レビューを頼む前に、書き残した項目を自分で見つけて直したい
- 成功の見方: 実際のリポジトリで審査前に使い、ひな形や空欄についてのレビューの指摘が無くなる。印を無視する人が多い、または正当な空欄ばかりに付くなら、対象の項目を減らす
- 対象外:
  - 内容の良し悪し、粒度、故障モードの抜けの判定
  - S/O/D と CM の RPN。FA の点数は「Rating problems」が扱い、CM の RPN は自動計算される
  - 保存の禁止、本文の自動修正、仮の文字の一覧を変える設定

### spec.md の変更案
現在の記述との関係:
- "If the Failure Analysis's Failure Mode or Countermeasure's Content is missing, display the issue title instead." は変えない。題名を代わりに出したまま、印を足す。
- "If any rating cannot be read, do not calculate or warn." は RPN の警告についての決まりと読み、変えない。F-02-2 の印は、CM の Effect の3項目が未記入のときだけ出す。「5くらい」のように書いてあるが読めない値には出さない。

F-02-1 で変更する文(「RPN and filters」):
- 条件の一覧を "No countermeasure", "Unfinished countermeasure", "No PR", "Rating problems", and "Missing details" に置き換える。
- "Rating problems" の項目の後に、次を追加する。
  > * "Missing details" matches a row in which Failure Mode, Failure Cause, Failure Classification, Preventive Measure, Detection Method, or Effect is missing. Show "⚠ Missing" in each of these cells, below the displayed text if any. A field is missing when it is absent, empty, contains only an HTML comment, or contains only a placeholder: "TBD", "TBC", "TODO", "未定", "未記入", or only question marks, hyphens, or periods. Letter case is ignored. "TBD", "TBC", or "TODO" followed by a colon or an opening parenthesis is also a placeholder. "None" and "N/A" are not missing. Never change the issue body.

F-02-2 で変更する文:
- 上の最初の文を、次に置き換える。
  > "Missing details" matches a row in which any of these fields is missing: Failure Mode, Failure Cause, Failure Classification, Preventive Measure, Detection Method, or Effect of the Failure Analysis; Content, Effect(Effect), Effect(Occurrence), or Effect(Detection) of the Countermeasure.

### F-02-1 FA の未記入に印を付けて絞り込む
- 先行: F-01-2(同じ絞り込みの部品、spec の文、e2e の期待値を変えるため)
- 作るもの: 表を開くと、FA の文章の項目のうち未記入のセルに「⚠ Missing」が出る。「Missing details」を選ぶと、その行だけが残る。引き出しで直して保存すると、印が消える
- 受け入れ条件:
  - [ ] 対象は Failure Mode、Failure Cause、Failure Classification、Preventive Measure、Detection Method、Effect の6項目
  - [ ] 項目の行が無い、値が空、空白だけ、ひな形のコメントだけ(`<!-- insert failure cause -->`)のとき、未記入とする。作成画面のひな形のまま保存した FA は、6項目すべてに印が付く
  - [ ] `-->` の無い壊れたコメントで始まる値(`<!-- insert`)も未記入とする。issue の本文が null でもエラーにせず、6項目とも未記入とする
  - [ ] 値の全体が「TBD」「tbc」「TODO」「未定」「未記入」「?」「??」「？」「-」「...」なら未記入とする。「TBD: 試験後に記入」「TODO (ask HW)」「TBD（試験待ち）」も未記入とする
  - [ ] 「None」「N/A」「なし」「該当なし」「TODO list is not shown」「値は未定義になる」は記入済みとする
  - [ ] 仮の文字は元のまま出し、その下に印を足す。Failure Mode が未記入なら、今と同じく題名を出し、その下に印を足す。題名で補った後の値ではなく、本文の値で判定する
  - [ ] 印は8行の省略の外に出し、長い題名でも隠れない。色だけでなく文字で示す
  - [ ] 条件は「Rating problems」の後に並ぶ。件数は行数で数え、ほかの条件とは AND で組み合わさる
  - [ ] FA の無い単独の CM の行は、この切れでは一致しない。点数だけが空の FA も一致しない
  - [ ] `### analysis result` の見出しや、見出しの無い FA でも、今の読み取り結果に対して同じ判定をする
  - [ ] 印の文字をキーワードの絞り込みの対象にしない。数百行でも追加の API 呼び出しをせず、issue の本文も書き換えない
  - [ ] module テスト: 上の記入済み・未記入の例、本文が null、題名での補完、行の件数、AND を確かめる
  - [ ] e2e テスト: ひな形の原因が残った FA に印が出て、絞り込みで残り、引き出しで直すと印が消える。既存の審査前のデータは FA の5項目が無いので、絞り込みの表示は「No countermeasure (1), Unfinished countermeasure (1), No PR (3), Rating problems (2), Missing details (3)」になる
  - [ ] `spec.md` に F-02-1 の変更案を反映する

### F-02-2 CM の未記入も同じ絞り込みで見つける
- 先行: F-02-1
- 作るもの: CM の Content と Effect の3項目にも、同じ規則で「⚠ Missing」が出る。「Missing details」は、FA か CM のどちらかに未記入がある行を残す
- 受け入れ条件:
  - [ ] 対象は Content、Effect(Effect)、Effect(Occurrence)、Effect(Detection) の4項目。未記入の判定は F-02-1 と同じ関数を使う
  - [ ] ひな形のまま保存した CM は、4項目すべてに印が付く。本文が null でもエラーにしない
  - [ ] Content が未記入なら、今と同じく題名を出し、その下に印を足す
  - [ ] 数値として読まれた値(`3`)、「The severity is expected to decrease from 9 to 5.」、「5くらい」は記入済みとする
  - [ ] RPN が空でも印を付けない。「(calculated)」と「⚠ Calculated」の表示は今のまま変えない
  - [ ] FA の無い単独の CM の行にも当てる。CM の無い行は、FA の項目だけで判定する
  - [ ] FA と CM の両方に未記入があっても、1行は1と数える。同じ CM が2行に出れば、両方に印が出て2と数える
  - [ ] module テスト: 上の例と、FA だけ、CM だけ、両方が未記入の行を確かめる
  - [ ] e2e テスト: FA は記入済みで、CM の Effect(Detection) がひな形のままの行に印が出て、絞り込みで残る。単独の CM でも同じになる
  - [ ] `spec.md` に F-02-2 の変更案を反映する

## 確認事項
1. **GitHub の状態を表に出してよいか**(F-01 の前提)。`spec.md` は "Do not display Status, Owner, or Deadline fields." と決めている。
   - A(推奨): 本文の Status、Owner、Deadline は出さない決まりを残し、GitHub の状態だけを出す。
   - B: 状態も出さない。F-01 は中止し、F-02-1 の先行を「なし」に、条件の一覧と e2e の期待値から「Unfinished countermeasure」を除く。
2. **この計画の spec の変更案を承認するか。** `issue-implementer` は、issue と spec が矛盾すると実装を止める。
   - A(推奨): 承認し、issue に「spec.md の変更は承認済み。同じ PR で反映する」と書く。
   - B: 先に `spec.md` だけを変更し、その後で着手する。
3. **未記入の対象にする FA の項目。** 今の予防策が無い場合など、空欄が正しいと考える人には印が多く見える。
   - A(推奨): 6項目すべて。無い場合は「None」か「なし」と書いてもらう。
   - B: Failure Mode、Failure Cause、Effect の3項目だけ。
4. **I-19 の前に手作業の試行をするか。** P-06 は根拠が最も厚いが、今回は採用していない。
   - A(推奨): 実際のリポジトリ1つで、FA にフォルダーを対応付ける。直近の PR 10件で、見直すべき FA を見つけられるか、外れと維持の手間がどれだけあるかを調べる。
   - B: 試行せずに I-19 を計画する。
5. **確かめた点数と検証結果をどこに書くか**(#20 と I-17 の前提。F-01 と F-02 は止めない)。
   - A(推奨): CM の本文に新しい項目を足し、今の Effect は見込みの値として残す。
   - B: 試験記録へのリンクだけを本文に書く。
6. **#15 を F-01-1 に使うか。**
   - A(推奨): #15 の本文を F-01-1 の内容に更新し、新しい issue は作らない。
   - B: #15 を閉じ、新しく起票する。

F-01 と F-02 は、`src/manifest.json` の権限、送信先、PAT の扱いを変えない。権限の追加が要る案(I-20、I-23、I-28)は保留なので、今は判断しなくてよい。

## 未確認
- 実際の利用者がいるか、審査前や普段の作業で表をどう使うか。
- `state_reason` が `not_planned` か `duplicate` になる実例。このリポジトリの実際の応答では、issue の `state` と `state_reason`(`completed` と空)、PR の `state`、`draft`、`merged_at` が一覧に含まれることを確かめた。`not_planned` と `duplicate` は GitHub API の知識に基づく。
- pains.md の出典の本文。この計画では pains.md の記述をそのまま使い、読み直していない。
- I-14 の表の権利、I-22 の編集履歴を今の PAT で取れるか。どちらも採用前に確かめる。
