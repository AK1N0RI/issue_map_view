# FMEA の課題
最終調査日: 2027-01-01

**読む前に:**
- 「高」は出典の条件を満たすという意味で、発生頻度の高さではない。どの課題も、企業の組み込み開発でどれだけ一般的かは分からない。
- 出典の多くは github.com の公開プロジェクト。ほかに論文・技術報告2件、IPA の事例2件、品質分野の掲示板と記事がある。企業の組み込み開発で FMEA を実施した事例は、東芝の1件だけ。
- 2004〜2005年の投稿や記事も含む。公開年を書いてあるが、現在も当てはまるかは確認していない。
- qualitydigest の2件は会員登録が必要なため、公開部分とコメント欄だけを読んだ。

## P-01 どの階層で何を分析するかが決まらず、FMEA のひな形が埋まらないまま残る
- 場面: 作成
- 誰が: ISO 26262 を扱うオープンソース基盤ソフトの開発者とレビュー担当、ソフトウェア FMEA を実施する企業のエンジニア
- 何が起きるか: 機能レベルの FMEA に、未回答の故障モデル21件とコピー用のひな形が残っていた。レビューで、コンポーネント側で扱う範囲との切り分けを求められ、書き直しになった。関連するコンポーネントの FMEA も非公式な表のままで、確定できていない。粒度が粗いとソフトウェア特有の故障モードまで掘り下げられず、細かいと時間が増える
- 今のしのぎ方: 機能レベルは共有インターフェースだけに絞り、残りをコンポーネントの FMEA に回す。未完成の分は別の issue にする。実施前に粒度と範囲を決め、不具合の多発箇所・変更点・クリティカルな箇所・複雑な箇所に絞る
- 確度: 高(粒度の決めにくさは2つの組織で確認。ひな形が残る実例は1つのプロジェクトだけ)
- 出典:
  - [IPA 先進的な設計・検証技術の適用事例報告書 2016年度版、東芝のソフトウェア FMEA](https://www.ipa.go.jp/files/000057619.pdf)(当事者の事例発表、2016年度版): 粒度は、故障モードの洗い出しやすさと「かけられる時間やエンジニアの能力」の両方を見て決める必要がある
  - [eclipse-score/lifecycle PR #984](https://github.com/eclipse-score/lifecycle/pull/984)(当事者の声、2026-11〜12): 着手時の状態は "21 fault models without an answer and a code block to copy"。レビュー担当が範囲の分割とひな形の使用を求めた
  - [eclipse-score/lifecycle issue #1179](https://github.com/eclipse-score/lifecycle/issues/1179)(当事者の声、2026-12-03): Health Monitor の FMEA が非公式な表で、ひな形が残り、故障モデルごとの適用可否と理由が未記入
- 推測: 粒度の基準が先に共有されていないと、手戻りが増える

## P-02 故障の連鎖や共通原因が Excel の行とシートに散らばり、把握と修正が難しい
- 場面: ツール
- 誰が: 不明(Excel の代わりになるツールやひな形の作者)
- 何が起きるか: 故障の連鎖が多くのシートに分かれ、評価や管理が難しくなる。1つの原因を複数の故障モードで共有すると行が重複し、修正が食い違う。結合セルの手直しも要る
- 今のしのぎ方: 行ごとに特性要因図など別のツールを併用する
- 確度: 中(当事者の声とみなせるのは1件。ほかの2件はベンダー)
- 出典:
  - [hapi-ds/pyFMEA](https://github.com/hapi-ds/pyFMEA)(自作ツールの作者の声、公開日不明): "you have many failure chains spread across many sheets, which are then difficult to assess or manage"
  - [aiag-vda-dfmea-excel-template](https://github.com/ekengineeringlab-source/aiag-vda-dfmea-excel-template)(有料ツールを宣伝するベンダー、公開日不明): 原因の共有で重複行と編集のずれが生じ、数百行の AP 計算式は壊れやすいと主張
  - [Quality Digest 32334 のコメント欄](https://www.qualitydigest.com/node/32334/)(Excel アドインを宣伝するベンダー、2019-11-07): 自動車サプライヤーでは Excel が一般的だが、関係構造や文書リンクの機能が無いと主張
- 推測: なし

## P-03 S/O/D の点数の根拠が弱く、議論して決めた後は実態と照合されない
- 場面: 評価
- 誰が: FMEA レビューの参加者(業界・役割は不明)
- 何が起きるか: 3か4かで議論した後、次の監査までファイルが開かれない。勘で付けた発生度が、測定した確率のように扱われる恐れもある
- 今のしのぎ方: 点数ごとに理由と証拠を残す、工程データと照合する(どちらも出典の作者の提案)
- 確度: 高(ただし3件とも個人の見解で、役割が不明。実測データは無い)
- 出典:
  - [misc.industry.quality の投稿](https://groups.google.com/g/misc.industry.quality/c/eKwx8VTDKVM)(掲示板の投稿者の声、2021-06-16): FMEA は意見に大きく依存し、RPN には "inconsistency from user to user" があると指摘
  - [FMEA-Reality-Check](https://github.com/HeldTogetherWithCoffee/FMEA-Reality-Check)(自作ツールの作者の声、公開日不明): "argued over whether something is a 3 or a 4, and then not opened the file again until the next audit"。点数と測定値が食い違う例は、作者が作った模擬例
  - [OpenSpec issue #2191](https://github.com/Fission-AI/OpenSpec/issues/2191)(機能要望の提案者の声、2026-11-02): "model intuition is not a measured failure probability"。不明な値を低リスクとみなさないことも求めている
- 推測: なし。評価者やチームの間で点数がどれだけばらつくかを示すデータは、確認できていない

## P-04 RPN の値だけでは、対策すべき故障モードを正しく選べない
- 場面: 評価
- 誰が: 不明
- 何が起きるか: 順序尺度の掛け算なので、値の大小がリスクの大小と一致するとは限らない。掛けると元の S や O の点数も見えなくなる。RPN が低いだけで受容できると誤解される恐れもある
- 今のしのぎ方: AIAG-VDA の AP を使う。影響度と発生度のマトリクスで見る(投稿者の提案)
- 確度: 高(ただし、どれも主張で、選び間違えた実例は無い)
- 出典:
  - [misc.industry.quality の投稿](https://groups.google.com/g/misc.industry.quality/c/eKwx8VTDKVM)(掲示板の投稿者の声、2021-06-16): "The use of the RPN distorts the assessment of risk"。掛け算が元の点数を隠すことと、検出度がリスクの定義に含まれないことを理由に挙げる
  - [Semantic-Anchors issue #756](https://github.com/LLM-Coding/Semantic-Anchors/issues/756)(二次記事、2026-09-30): "multiplying ordinal scales is mathematically dubious and invites gaming"。Krisper (2021) の主張として紹介。同じページに、この理由付けは AIAG-VDA ハンドブックには無いとの注記がある。引用元は未確認
  - [OpenSpec issue #2191](https://github.com/Fission-AI/OpenSpec/issues/2191)(機能要望の提案者の声、2026-11-02): RPN が低いことだけで受容とみなすべきではないと主張
- 推測: なし

## P-05 対策や再評価が終わらないまま残り、FMEA を確定できない
- 場面: 対策の追跡
- 誰が: 安全関連ソフトの開発者、神経刺激・計測機器のファームウェア開発者
- 何が起きるか: 対策が未完の項目を確定扱いにすると、文書のビルドが壊れる。別のプロジェクトでは、FMEA の残項目4件に追跡用の issue が無く、リスクの再採点も人の判断待ちで止まっていた
- 今のしのぎ方: 項目を draft に戻す。未完の対策を issue にして FMEA からリンクする
- 確度: 高
- 出典:
  - [eclipse-score/baselibs PR #847](https://github.com/eclipse-score/baselibs/pull/847)(当事者の声、2026-11-18): "Sets `:status: draft` for the safety analysis whose mitigation is not finished yet"
  - [eclipse-score/persistency PR #551](https://github.com/eclipse-score/persistency/pull/551)(当事者の声、2026-10〜12): FMEA と DFA の未解決点を issue #760〜#765 にひも付け、解決まで draft に戻す方針
  - [NeuroPulse issue #467](https://github.com/stevehickman/NeuroPulse/issues/467)(当事者の声、AI 支援あり、2026-09-26): FMEA の残項目4件に追跡用の issue が無かった。どれも判断かデータを待っている
  - [NeuroPulse issue #395](https://github.com/stevehickman/NeuroPulse/issues/395)(当事者の声、AI 支援あり、2026-09-23): 新しい設計に合わせたリスクの再採点が未了(FMEA と連動するリスク管理ファイルの話)
- 推測: 対策の進み具合と FMEA の状態が別々に管理されていると、残項目に気づきにくい。担当者や期限の欠落が原因だと示す実例は確認できていない

## P-06 設計やコードが変わっても FMEA が追従せず、古い記述と点数が残る
- 場面: 変更への追従
- 誰が: 組み込みファームウェアの開発者、FMEA レビューの参加者、自動車の生産システムを扱う品質エンジニア
- 何が起きるか: 廃止した動作が FMEA に残り、関連文書もまとめて改訂することになった。追従させる場合も、変更を全 FMEA の行と照合する作業が要る。照合は専門家の知識と調整力に頼るため、手間がかかり誤りやすい。実際に起きた不具合が FMEA に反映されないという指摘もある
- 今のしのぎ方: 基準版を凍結し、変更が触れた原因だけを再採点する。品質エンジニアが設計資料を手作業で見直し、各分野の専門家に確かめる
- 確度: 高
- 出典:
  - [Efficient FMEA Re-Validation(TU Wien の技術報告)](https://repositum.tuwien.at/bitstream/20.500.12708/19984/1/Rinker-2021-Efficient%20FMEA%20Re-Validation%20Multi-view%20Model%20Integration%20in%20A...-ao.pdf)(一次資料、2021-11-01): 後工程では "late changes in the design documentation are often not considered"。4組織の専門家9人とのワークショップなどに基づくが、対象は製品の組み込み開発ではなく生産システム
  - [Living FMEAs Need Links](https://www.qualitydigest.com/node/5060/)(品質専門誌の意見記事、2005-01-19): 実際の問題が起きても FMEA が更新されず、"the document is as dead as a doorknob" と指摘
  - [NeuroPulse PR #512](https://github.com/stevehickman/NeuroPulse/pull/512)(当事者の声、AI 支援あり、2026-10-01): 設計では廃止済みなのに "FMEA-M05-04 still said the safety MCU's baseline refreshes every 5 s"
  - [LionDriver PR #503](https://github.com/jherrodthomas/LionDriver/pull/503)(当事者の声、点数は AI の下書き、2026-10-26): "Every code change since BL-006 was checked against the rows of all four FMEAs"。SW FMEA だけで故障モード93件、原因149件
  - [FMEA-Reality-Check](https://github.com/HeldTogetherWithCoffee/FMEA-Reality-Check)(自作ツールの作者の声、公開日不明): 次の監査までファイルが開かれないと指摘
- 推測: どの行が変更の影響を受けるかを探す手間が、更新を後回しにする一因になりうる

## P-07 故障モードが要求・対策・テストとつながらず、対処済みかどうかをたどれない
- 場面: 連携
- 誰が: 安全分析を行うソフトウェア開発者
- 何が起きるか: FMEA に ID や要求へのリンクが無く、追跡できない。故障モードが文章だけで、実行できるモデルやテストと切り離されている。リンク漏れがレビューで見つかることもある。リンクの管理を人手に頼ると、不正確になり工数も増える
- 今のしのぎ方: ID と要求の列を足す。漏れたリンクは後続の PR で補う。正式なリンクを使わず、資料を読む、同僚に聞く、課題管理ツールを検索する
- 確度: 高
- 反証: リンクがあれば使われるとは限らない。下の変更影響分析の研究では、リンクを「とても役立つ」としたのは14人中3人、「役立たない」も3人だった
- 出典:
  - [Efficient FMEA Re-Validation(TU Wien の技術報告)](https://repositum.tuwien.at/bitstream/20.500.12708/19984/1/Rinker-2021-Efficient%20FMEA%20Re-Validation%20Multi-view%20Model%20Integration%20in%20A...-ao.pdf)(一次資料、2021-11-01): 品質エンジニアは FMEA と設計モデルの間のリンクを "does not maintain links ... explicitly"(生産システムの話)
  - [Information Seeking Behavior in Change Impact Analysis](https://ar5iv.labs.arxiv.org/html/1703.01897)(論文、2017): 安全関連の産業用制御システムを開発する1社の14人に面接。古い部分のリンクは不完全で、維持費も増えたとの声がある。FMEA には触れていない
  - [IPA 先進的な設計・検証技術の適用事例報告書 2015年度版、15-B-3](https://www.ipa.go.jp/archive/files/000049401.pdf)(紹介ツールを扱うベンダーの事例発表、2015年度版): 成果物が別々の保管場所にあり、トレーサビリティの管理・保守は「手間がかかり不正確なものになる」。FMEA には触れていない
  - [Ghoti issue #134](https://github.com/lilyporter/Ghoti/issues/134)(当事者の声、学生のプロジェクトと見られる、2026-11-12): "Add IDs and a requirements column so each failure can be traced"
  - [syscribe issue #306](https://github.com/sjames/syscribe/issues/306)(当事者の声、2026-10-11): "the safety analyses (FMEA, FTA) and the executable models are not connected"
  - [eclipse-score/persistency PR #481](https://github.com/eclipse-score/persistency/pull/481)(当事者の声、2026-10-08〜29): レビュー担当が、故障の対策へのリンクが1件欠けていると指摘
- 推測: なし

## P-08 Excel の安全分析では、誰がどの値を変えたかを追えず、変更を反映前にレビューできない
- 場面: レビュー・監査
- 誰が: 不明(FMEDA 用ツールの作者)
- 何が起きるか: 2つの版の差分を取れないため、診断カバレッジが 0.90 から 0.99 に変わっても、変更した人が分からず、反映前の確認もできない
- 今のしのぎ方: 不明
- 確度: 中(安全分析の声は1件。FMEA に近い FMEDA の話)
- 出典:
  - [fmeda-toolkit](https://github.com/90insu/fmeda-toolkit)(自作ツールの作者の声、公開日不明): "you cannot see who changed a diagnostic coverage claim from 0.90 to 0.99"
  - [xlsx-review](https://github.com/Keremozdemirra/xlsx-review)(自作ツールの作者の声、公開日不明): Excel には `git diff` に当たるものが無いと指摘。FMEA には触れていない
- 推測: FMEA の S/O/D の変更でも同じことが起きる

## P-09 監査が近づいてから、安全分析を実態に合わせ直し、抜けを埋めることになる
- 場面: レビュー・監査
- 誰が: ISO 26262 を扱うオープンソース基盤ソフトの開発者とレビュー担当
- 何が起きるか: 監査での提示を控えて、安全分析を現状に合わせて更新し、5人にレビューを頼んだ。その後の正式レビューの準備でも、未実装の対策や対策 issue の無い項目を点検し直した
- 今のしのぎ方: 期限を決めて事前レビューを行い、残りは issue と後続の PR に回す
- 確度: 中(出典は複数だが、同じプロジェクト)
- 出典:
  - [eclipse-score/persistency PR #481](https://github.com/eclipse-score/persistency/pull/481)(当事者の声、2026-10-08〜29): 更新した分析を "next Audit at 5th November" で示す必要があると説明
  - [eclipse-score/persistency PR #551](https://github.com/eclipse-score/persistency/pull/551)(当事者の声、2026-10〜12): 点検対象に "mitigations which are not implemented, insufficient entries without mitigation issue" を挙げている
- 推測: 日頃から FMEA の状態が見えていれば、監査前の作業を減らせる可能性がある

## P-10 ソフトウェアでは有効な故障モードを思いつきにくく、抜けが出ても十分かどうかを判断できない
- 場面: 作成
- 誰が: ソフトウェア FMEA を実施する企業のエンジニア(特に経験の浅い人)
- 何が起きるか: ソフトウェアの不具合は条件の組み合わせで起きることが多く、故障モードの発想が経験に左右される。思考過程が残らないので、後から十分だったかを判断したり、再評価したりできない。この難しさから、リスクアセスメント手法が製品開発に普及しにくかった
- 今のしのぎ方: 過去の不具合から作った観点リストを使う。半日〜1日の教育と約1週間の支援を行い、詰まったらヒントを与える
- 確度: 中(1社の事例)
- 出典:
  - [IPA 先進的な設計・検証技術の適用事例報告書 2016年度版、東芝のソフトウェア FMEA](https://www.ipa.go.jp/files/000057619.pdf)(当事者の事例発表、2016年度版): 有効な故障モードの列挙は「一般には困難であり、思考過程が残らないので十分性の判断や再評価を行うことができない」
- 推測: なし

## P-11 FMEA は工数がかかり、それに見合う成果があるかを示しにくい
- 場面: 作成
- 誰が: 設計プロセスで FMEA を使う担当者、ソフトウェア FMEA を展開する企業の推進者
- 何が起きるか: 専門家を集めて故障モードを網羅すると費用がかさむのに、設計の改善につながらないと感じる人がいる。同じ条件で実施の有無を比べるのは、開発コストの面から難しい
- 今のしのぎ方: 重要な特性や変更点に対象を絞る。実施後のアンケートと不具合の発現密度で効果を測る
- 確度: 高
- 反証: 改善が少ないのは設計が適切な証拠だという返信がある。東芝の事例では、7人で68人時をかけて1人時あたり0.45個の新しい故障モードを見つけ、実施した4部品では最終試験後3か月間に不具合が出なかった
- 出典:
  - [misc.industry.quality の投稿](https://groups.google.com/g/misc.industry.quality/c/eKwx8VTDKVM)(当事者の声、2004年8〜9月): "expensive process that does not often yield any useful design improvements"
  - [IPA 先進的な設計・検証技術の適用事例報告書 2016年度版、東芝のソフトウェア FMEA](https://www.ipa.go.jp/files/000057619.pdf)(当事者の事例発表、2016年度版): 実施は「開発工数の増大につながる場合がある」ため、効果を定量的に示すことが重要だとしている
- 推測: なし

## P-12 顧客や規格に提出するための書類作りになり、FMEA が設計の判断に使われない
- 場面: レビュー・監査
- 誰が: 規格適合や顧客要求のために FMEA を作る組織(自動車のサプライヤー、生産システムの構築会社など)
- 何が起きるか: 納品前にだけ作成・更新され、途中で見直されない。後工程で問題が見つかり、高くつく設計変更につながる。様式を埋めることに意識が向き、故障の検討が進まないこともある
- 今のしのぎ方: 是正処置の記録と FMEA をつなぐ(記事の著者の提案)
- 確度: 高
- 出典:
  - [Efficient FMEA Re-Validation(TU Wien の技術報告)](https://repositum.tuwien.at/bitstream/20.500.12708/19984/1/Rinker-2021-Efficient%20FMEA%20Re-Validation%20Multi-view%20Model%20Integration%20in%20A...-ao.pdf)(一次資料、2021-11-01): 規制対応の文書として作る場合は頻繁な更新が行われず、"findings in late project phases can lead to expensive late design changes"
  - [Living FMEAs Need Links](https://www.qualitydigest.com/node/5060/)(品質専門誌の意見記事、2005-01-19): 多くの組織で、顧客要求や規格適合のための "file stuffer" になっていると指摘
  - [misc.industry.quality の投稿](https://groups.google.com/g/misc.industry.quality/c/eKwx8VTDKVM)(当事者の声、2004年8〜9月): 供給者の提出書類を数千件見た投稿者が、記入済みの様式は FMEA そのものではないと注意。別の投稿者も、様式への集中が検討を妨げることがあると書いている
- 推測: P-06 は変更に追いつけない問題、こちらは更新する動機が無い問題。両方が重なると形骸化が進む

## P-13 AIAG-VDA の方式に移ると、作成する FMEA の数と手順が増える
- 場面: 作成
- 誰が: 自動車のサプライヤー
- 何が起きるか: 部品の仕様の誤りを製品の故障に直接結び付けられず、部品ごとに DFMEA が要る。PFMEA でも構造・機能・故障のツリーを作る必要があり、根本原因を書きにくい
- 今のしのぎ方: 不明
- 確度: 低(利害がありうる1人の主張で、ハンドブック正式版が出る前のもの)
- 出典:
  - [Quality Digest 32334 のコメント欄](https://www.qualitydigest.com/node/32334/)(FMEA 関連会社のサイトへ誘導する記事著者、2019-01-11): "If your product has 30 components, you will have a minimum of 30 DFMEAs"
- 推測: 正式版でも同じ負担が生じるかは確認できていない

## P-14 Excel から FMEA 専用ツールに移るには、費用と教育の負担が大きい
- 場面: ツール
- 誰が: 自動車のサプライヤー
- 何が起きるか: 専用ツールの費用と習得の時間が壁になり、機能が足りないまま Excel を使い続ける
- 今のしのぎ方: Excel にアドインを足す(ベンダーの提案)
- 確度: 低(ベンダーの宣伝だけ)
- 出典:
  - [Quality Digest 32334 のコメント欄](https://www.qualitydigest.com/node/32334/)(Excel アドインを宣伝するベンダー、2019-11-07): "change to an FMEA software could cost a lot of money and time to training"
- 推測: Excel を使い続ける理由が費用と教育だという因果は、出典が直接示したものではない

## P-15 分析範囲の認識が関係者の間でずれると、範囲外や境界で起きた不具合がトラブルになる
- 場面: レビュー・監査
- 誰が: ソフトウェア・ハードウェア・システムの開発者、関係部署、上長、顧客
- 何が起きるか: 決めた範囲の外や、ソフトウェアとハードウェアの境界で不具合が起きることがある。どこが重要かの認識が違うと、関係者間のトラブルになる
- 今のしのぎ方: 範囲・粒度・実施時期・実施者を事前にレビューして合意し、その証跡を残す
- 確度: 中(1社の事例。トラブルの具体例は書かれていない)
- 出典:
  - [IPA 先進的な設計・検証技術の適用事例報告書 2016年度版、東芝のソフトウェア FMEA](https://www.ipa.go.jp/files/000057619.pdf)(当事者の事例発表、2016年度版): 「重要な範囲の認識が違うことによるトラブルを避けるためにも」事前の合意が重要だとしている
- 推測: なし

## 調査範囲
検索語のうち「GH」は github.com に、「許可」は利用者が許可したホストに絞ったもの。印の無いものは絞り込みなし。

| 場面 | 検索語 | 結果 |
|---|---|---|
| 作成 | `FMEA forum "failure modes" level of detail too much time team tedious frustrating engineers quality forum` / `FMEA 故障モード 洗い出し 粒度 記入 手間 課題 論文` / GH `eclipse-score safety analysis FMEA issue failure mode too detailed effort template unclear feature component level` | P-01、P-10、P-11、P-13。工数の実績は東芝の1例(7人で68人時)だけ |
| 評価 | `FMEA severity occurrence detection rating inconsistency between teams reliability study RPN validity` / `FMEA 影響度 発生度 検出度 採点 ばらつき RPN 問題点 AIAG-VDA AP` / 許可 `FMEA 評価点 ばらつき 評価者 RPN 危険優先数 問題` / GH `FMEA severity occurrence detection RPN subjective inconsistent scoring action priority AIAG-VDA` / GH `FMEA ratings disagree reviewers severity occurrence rating wrong re-score issue team calibration` | P-03、P-04。評価者間のばらつきのデータと、AP の採点そのものの困りごとは見つからず(AIAG-VDA 方式の作成負担は P-13) |
| 対策の追跡 | `FMEA recommended actions not followed up overdue responsible due date re-rate after action problem forum` / `FMEA 対策 担当者 期限 フォロー 実施後 再評価 されない 課題` / 許可 `FMEA 対策 フォロー 再評価 実施されない 問題点 形骸化` / GH `FMEA mitigation actions tracking issues owner status audit evidence` / GH `FMEA open actions not closed mitigation not implemented "FMEA" issue firmware hardware recommended action still open` | P-05。担当者・期限の欠落の実例は見つからず |
| 変更への追従 | `FMEA living document not updated after design change problem survey practitioners` / `FMEA 形骸化 設計変更 更新されない 原因 事例` / GH `FMEA review update after design change outdated safety analysis issue process` / GH `FMEA stale out of date firmware changed "FMEA" does not match implementation issue` | P-06 |
| 連携 | `FMEA traceability requirements tests Jira embedded software safety analysis challenges interview study practitioners` / `FMEA 要求 トレーサビリティ テスト 課題管理ツール 連携 組み込み 機能安全 課題` / GH `FMEA issue discussion traceability requirements tests software failure modes safety analysis` / GH `FMEA 故障モード 安全分析 issue 更新 トレーサビリティ 対策 未完了 組み込み` | P-07。課題管理ツールとの連携に絞った困りごとは見つからず |
| レビュー・監査 | `FMEA audit findings evidence customer review cross-functional team disagreement forum` / `FMEA recommended actions not completed customer audit finding high RPN no action`(elsmar.com、eng-tips.com に限定) / `FMEA レビュー 監査 指摘 証跡 部門間 合意 デザインレビュー 課題 DRBFM` / 許可 `FMEA recommended actions not implemented follow-up ratings disagreement audit spreadsheet` / GH `eclipse-score FMEA inspection review checklist finding audit safety manager approval` | P-08、P-09、P-12、P-15。顧客監査での指摘の実例は見つからず |
| ツール | `FMEA Excel vs software forum expensive license APIS IQ-FMEA usability review` / `FMEA software vs Excel spreadsheet experience expensive forum`(elsmar.com、eng-tips.com に限定) / `FMEA Excel 運用 限界 専用ツール 費用 使いにくい 事例` / GH `FMEA tool why we built this Excel spreadsheets problem embedded safety README` / GH `github FMEA spreadsheet Excel version control diff review open source tool issue` / GH `"FMEA" commercial software license expensive alternative spreadsheet "we use" Excel discussion engineers open source FMEA editor` / GH `FMEA 故障モード 影響解析 ツール Excel 課題 設計変更 レビュー` | P-02、P-14。専用ツールの費用はベンダーの主張だけ。使い勝手について利用者の声は見つからず |
| 横断 | `FMEA practice survey automotive suppliers problems resources time actions follow-up Johnson Khan study PFMEA effectiveness` / `FMEA 実施 アンケート 調査 企業 問題点 工数 形骸化 信頼性 日科技連 研究会 報告` | 実施状況のアンケート調査は本文未確認 |

### 本文を読んだが該当なし
| URL | 内容 |
|---|---|
| https://www.jstage.jst.go.jp/article/quality/55/3/55_150/_article/-char/ja | 医療分野の FMEA の論文(2025-07-15)。抄録だけを読んだ。問題点を示すとあるが、中身は抄録に書かれていない |

### 本文を開けなかったページ
調査担当の環境から github.com 以外は開けず、許可されたページの本文は依頼元が取得した。下は、それでも読めなかったもの。

| URL | 理由 |
|---|---|
| https://www.jstage.jst.go.jp/article/safety/32/1/32_17/_pdf | 調査担当の環境ではホスト名を解決できず(`ENOTFOUND`)。本文の提供も無い |
| https://ipsj.ixsq.nii.ac.jp/record/90501/files/IPSJ-SE13179034.pdf | 依頼元でも取得できず(ファイルの保存先が許可外など) |
| https://www.ieice.org/publications/conference-FIT-DVDs/FIT2013/data/pdf/B-027.pdf | 依頼元でも取得できず(405) |
| https://dlib.si/stream/URN:NBN:SI:DOC-1UGV0WEU/076c8a5e-50f7-470a-9228-a5ac6a03349c/PDF | 依頼元でも取得できず(ファイルの保存先が許可外など) |
| https://elsmar.com/elsmarqualityforum/threads/process-design-fmeas-what-are-the-best-practices.5017/post-36019 | 許可前は `ENOTFOUND`。許可後はサイト側が 403 を返すとの報告を受け、再試行せず |
| https://link.springer.com/article/10.1186/1472-6963-12-150 | 許可前は `ENOTFOUND`。許可後は許可外の idp.springer.com へ転送されるとの報告を受け、再試行せず |
| https://www.hbkworld.com/en/knowledge/resource-center/articles/rethinking-fmea-why-Its-time-to-move-beyond-spreadsheets | `ENOTFOUND`(許可対象外) |

### 未確認の手がかり
検索結果の要約だけに基づく。本文とは照合していないので、課題の根拠にしないこと。「未取得」は、開こうとしなかったページ。

| 場面 | 手がかり | 確かめるページ |
|---|---|---|
| 作成 | ソフトウェアでは故障モードを抽出しにくい(P-10 の裏付け候補) | 上の表の IPSJ、IEICE |
| 作成 | サプライヤーの多くが PFMEA を時間のかかる事務作業と見ている(P-11、P-12 の裏付け候補) | 上の表の dlib.si |
| 評価 | 2チームの FMEA の見積もりが実際のインシデント報告と食い違った(医療分野) | 上の表の Springer |
| 評価 | 確率の積を評点の積で置き換える RPN の計算に問題がある(P-04 の裏付け候補) | 上の表の J-STAGE(safety/32/1) |
| 対策の追跡 | 表計算や紙では期限切れの対策に気づく仕組みが無い(ベンダー) | https://llumin.com/?p=18237 (未取得) |
| 変更への追従 | 定期的な更新に誰も手が回らず、一人が書く厄介な文書になりがち(P-06 の裏付け候補) | 上の表の elsmar |
| レビュー・監査 | RPN が高いのに対策欄が「なし」だと、外部の人に問題視される | https://elsmar.com/elsmarqualityforum/threads/process-fmea-no-evidence-that-actions-are-considered-or-taken-high-rpns.934/ (未取得。この主張の掲載スレッドかは未特定) |
| ツール | 専用ツールは制約が強く、新人には難しい。一方で Excel は安く使いやすいが、入念な見直しが要る | https://elsmar.com/elsmarqualityforum/threads/do-you-use-software-and-or-database-for-fmeas-rather-than-excel.23650/ (未取得。この主張の掲載スレッドかは未特定) |
