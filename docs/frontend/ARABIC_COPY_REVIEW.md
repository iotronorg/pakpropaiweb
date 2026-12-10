# Arabic copy review — UAE launch

Prepared in frontend session 56 (FE‑ANL‑007) for the Arabic reviewer the owner appoints. All of this text was written by Claude and **has not been read by a native speaker**. Phase 6 asks for a sign‑off before the UAE launch.

**453 texts.** The rest of the interface is tracked as KI‑FE‑013.

How to review: change the "Arabic" text, or write OK in the last column. Words in `{braces}` and tags like `<b>` are filled in by the app: keep them exactly. "—" in English means the English text comes from the market data. The text lives in `src/messages/ar.json` under the key shown.

Questions for the reviewer first:

1. Rent period: "120,000 AED / سنوياً" — or "سنويًا", or "في السنة"? (the app uses both spellings of the tanween today)
2. Area: "قدم مربع" for square feet, "م²" for square metres, "فدان" for acres (an Egyptian feddan is a different size)?
3. Currency: the code "AED" after the number — or "د.إ"?
4. Compact rupee amounts are shown in millions ("12.5 مليون PKR"), not lakh and crore.
5. Licence numbers: "BRN الوسيط" and "ORN الوكالة" — is the English abbreviation expected?

Words in code rather than in the messages file (`src/lib/format/index.ts`): the rent periods and area units of questions 1 and 2.

## Analytics, AI assistant and Reports (Phase 6) (319)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `analytics.title` | Performance | الأداء | |
| `analytics.subtitle.team` | How quickly your team replies, how viewings go and how leads turn into deals. | مدى سرعة رد فريقك، وكيف تسير المعاينات، وكيف تتحول العملاء المحتملون إلى صفقات. | |
| `analytics.subtitle.self` | How quickly you reply, how your viewings go and how your leads turn into deals. | مدى سرعة ردك، وكيف تسير معايناتك، وكيف يتحول عملاؤك المحتملون إلى صفقات. | |
| `analytics.period` | {range} · days in {zone} | {range} · الأيام بتوقيت {zone} | |
| `analytics.comparedWith` | compared with {range} | مقارنةً بـ {range} | |
| `analytics.vsPrevious` | vs the {days} days before | مقارنةً بالأيام الـ {days} السابقة | |
| `analytics.kpiHeading` | Figures for the period | أرقام الفترة | |
| `analytics.personal` | Period figures are shown inside an organization. Open your organization's workspace to see them. | تظهر أرقام الفترة داخل المؤسسة. افتح مساحة عمل مؤسستك لرؤيتها. | |
| `analytics.badPeriod` | That period can't be shown. Choose another one. | لا يمكن عرض هذه الفترة. اختر فترة أخرى. | |
| `analytics.noAccess.title` | Performance isn't available to you | الأداء غير متاح لك | |
| `analytics.noAccess.body` | Managers, viewers and agents of the organization see performance figures. | يرى مديرو المؤسسة والمشاهدون والوكلاء أرقام الأداء. | |
| `analytics.refused.title` | You can't see these figures | لا يمكنك رؤية هذه الأرقام | |
| `analytics.refused.body` | Only the organization's managers, viewers and agents see performance figures. | يرى أرقام الأداء مديرو المؤسسة والمشاهدون والوكلاء فقط. | |
| `analytics.unit.pct` | {n} % | {n}٪ | |
| `analytics.unit.points` | {n} pts | {n} نقطة | |
| `analytics.unit.minutes` | {n} min | {n} دقيقة | |
| `analytics.unit.hours` | {n} h | {n} ساعة | |
| `analytics.unit.days` | {n} days | {n} يوم | |
| `analytics.unit.rating` | {n} / 5 | {n} / 5 | |
| `analytics.kpi.received` | Enquiries received | الاستفسارات الواردة | |
| `analytics.kpi.receivedHint` | {answered} answered · {unanswered} waiting | {answered} تم الرد · {unanswered} بانتظار الرد | |
| `analytics.kpi.within1h` | Answered within 1 hour | تم الرد خلال ساعة | |
| `analytics.kpi.within1hHint` | Of all enquiries received | من جميع الاستفسارات الواردة | |
| `analytics.kpi.medianReply` | Typical first reply | الرد الأول المعتاد | |
| `analytics.kpi.medianReplyHint` | Median time to the first reply | الوسيط حتى الرد الأول | |
| `analytics.kpi.viewings` | Viewings held | المعاينات المنجزة | |
| `analytics.kpi.viewingsHint` | {scheduled} booked · {cancelled} cancelled | {scheduled} محجوزة · {cancelled} ملغاة | |
| `analytics.kpi.noShow` | No-shows | عدم الحضور | |
| `analytics.kpi.noShowHint` | {n, plural, =0 {No visitor missed a viewing} one {# visitor didn't come} other {# visitors didn't come}} | {n, plural, =0 {لم يتغيب أي زائر} one {زائر واحد لم يحضر} two {زائران لم يحضرا} few {# زوار لم يحضروا} many {# زائرًا لم يحضروا} other {# زائر لم يحضروا}} | |
| `analytics.kpi.rating` | Visitor rating | تقييم الزوار | |
| `analytics.kpi.ratingHint` | {n, plural, =0 {No reviews yet} one {# review} other {# reviews}} | {n, plural, =0 {لا توجد تقييمات بعد} one {تقييم واحد} two {تقييمان} few {# تقييمات} many {# تقييمًا} other {# تقييم}} | |
| `analytics.kpi.assigned` | Leads assigned | العملاء المحتملون المسندون | |
| `analytics.kpi.assignedHint` | {n} qualified | {n} مؤهل | |
| `analytics.kpi.conversion` | Leads closed | العملاء المحتملون المغلقون | |
| `analytics.kpi.conversionHint` | {n, plural, one {# lead closed} other {# leads closed}} | {n, plural, one {عميل واحد مغلق} two {عميلان مغلقان} few {# عملاء مغلقون} many {# عميلًا مغلقًا} other {# عميل مغلق}} | |
| `analytics.table.title` | By agent | حسب الوكيل | |
| `analytics.table.description` | Each agent's figures for the period. Open an agent to see theirs alone. | أرقام كل وكيل للفترة. افتح وكيلًا لرؤية أرقامه وحده. | |
| `analytics.table.agent` | Agent | الوكيل | |
| `analytics.table.received` | Enquiries | الاستفسارات | |
| `analytics.table.within1h` | Within 1 h | خلال ساعة | |
| `analytics.table.medianReply` | First reply | الرد الأول | |
| `analytics.table.viewings` | Viewings | المعاينات | |
| `analytics.table.noShow` | No-shows | عدم الحضور | |
| `analytics.table.rating` | Rating | التقييم | |
| `analytics.table.assigned` | Leads | العملاء | |
| `analytics.table.conversion` | Closed | المغلقة | |
| `analytics.table.ofScheduled` | {done} of {all} | {done} من {all} | |
| `analytics.table.empty` | No agents in this organization yet. | لا يوجد وكلاء في هذه المؤسسة بعد. | |
| `analytics.table.card` | {received} enquiries · first reply {reply} · {viewings} viewings · {assigned} leads · {conversion} closed | {received} استفسار · الرد الأول {reply} · {viewings} معاينة · {assigned} عميل · {conversion} مغلقة | |
| `analytics.agent.back` | All agents | كل الوكلاء | |
| `analytics.agent.heading` | {name} | {name} | |
| `analytics.agent.notFound.title` | Agent not found | لم يتم العثور على الوكيل | |
| `analytics.agent.notFound.body` | This agent isn't an active member of the organization. | هذا الوكيل ليس عضوًا نشطًا في المؤسسة. | |
| `analytics.trend.title` | {figure} over the period | {figure} خلال الفترة | |
| `analytics.trend.help` | The chosen period, step by step. The first and last week or month may be only partly inside it. | الفترة المختارة خطوة بخطوة. قد يقع الأسبوع أو الشهر الأول والأخير داخلها جزئيًا فقط. | |
| `analytics.trend.figure` | Figure | الرقم | |
| `analytics.trend.by` | Show by | العرض حسب | |
| `analytics.trend.metric.enquiries` | Enquiries received | الاستفسارات الواردة | |
| `analytics.trend.metric.viewings_scheduled` | Viewings booked | المعاينات المحجوزة | |
| `analytics.trend.metric.viewings_completed` | Viewings held | المعاينات المنجزة | |
| `analytics.trend.metric.leads_assigned` | Leads assigned | العملاء المُسندون | |
| `analytics.trend.metric.leads_closed` | Leads closed | العملاء المغلقون | |
| `analytics.trend.interval.day` | Day | يوم | |
| `analytics.trend.interval.week` | Week | أسبوع | |
| `analytics.trend.interval.month` | Month | شهر | |
| `analytics.trend.column.day` | Day | اليوم | |
| `analytics.trend.column.week` | Week | الأسبوع | |
| `analytics.trend.column.month` | Month | الشهر | |
| `analytics.trend.weekOf` | Week of {day} | أسبوع {day} | |
| `analytics.trend.empty` | Nothing in this period. | لا شيء في هذه الفترة. | |
| `analytics.self.title` | All time | كل الوقت | |
| `analytics.self.description` | Everything assigned to you in this organization. Deals closed and rating are your agent profile's, from every organization. | كل ما أُسند إليك في هذه المؤسسة. الصفقات المغلقة والتقييم من ملفك كوكيل، في كل المؤسسات. | |
| `analytics.self.totalLeads` | Leads | العملاء المحتملون | |
| `analytics.self.hotHint` | {n} hot · average score {score} | {n} ساخن · متوسط التقييم {score} | |
| `analytics.self.closedLeads` | Leads closed | العملاء المغلقون | |
| `analytics.self.avgResponse` | Average reply | متوسط الرد | |
| `analytics.self.avgResponseHint` | From assignment to first contact | من الإسناد حتى أول تواصل | |
| `analytics.self.listings` | Your active listings | عقاراتك النشطة | |
| `analytics.self.dealsHint` | {n} deals closed · rating {rating} | {n} صفقة مغلقة · التقييم {rating} | |
| `analytics.self.byStatus` | Leads by status | العملاء حسب الحالة | |
| `analytics.self.bySource` | Leads by source | العملاء حسب المصدر | |
| `analytics.self.none` | Nothing yet. | لا شيء بعد. | |
| `analytics.self.unverified` | Your agent profile isn't verified yet. Ask your organization's admin to verify it — clients trust verified agents more. | لم يتم التحقق من ملفك كوكيل بعد. اطلب من مسؤول مؤسستك التحقق منه — يثق العملاء أكثر بالوكلاء الموثقين. | |
| `analytics.self.noProfile` | You don't have an agent profile, so there are no all-time figures. | ليس لديك ملف وكيل، لذلك لا توجد أرقام لكل الوقت. | |
| `analytics.leaderboard.title` | Fastest to reply | الأسرع في الرد | |
| `analytics.leaderboard.description` | Over leads created in the chosen period: average hours from assignment to first contact. | على العملاء الذين وصلوا في الفترة المختارة: متوسط الساعات من الإسناد حتى أول تواصل. | |
| `analytics.leaderboard.rank` | Rank | الترتيب | |
| `analytics.leaderboard.agent` | Agent | الوكيل | |
| `analytics.leaderboard.reply` | Average reply | متوسط الرد | |
| `analytics.leaderboard.deals` | Deals closed | الصفقات المغلقة | |
| `analytics.leaderboard.rating` | Rating | التقييم | |
| `analytics.leaderboard.empty` | No agent has replied to a lead yet. | لم يرد أي وكيل على عميل محتمل بعد. | |
| `analytics.range.label` | Period | الفترة | |
| `analytics.range.from` | From | من | |
| `analytics.range.to` | To | إلى | |
| `analytics.range.apply` | Show | عرض | |
| `analytics.range.compare` | Compare with the period before | المقارنة بالفترة السابقة | |
| `analytics.range.preset.7d` | Last 7 days | آخر 7 أيام | |
| `analytics.range.preset.30d` | Last 30 days | آخر 30 يومًا | |
| `analytics.range.preset.90d` | Last 90 days | آخر 90 يومًا | |
| `analytics.range.preset.month` | This month | هذا الشهر | |
| `analytics.range.preset.last_month` | Last month | الشهر الماضي | |
| `analytics.range.preset.custom` | Choose dates | اختيار التواريخ | |
| `analytics.range.problem.missing` | Choose both dates. | اختر التاريخين. | |
| `analytics.range.problem.order` | "From" must be on or before "To". | يجب أن يكون تاريخ "من" في يوم "إلى" أو قبله. | |
| `analytics.range.problem.tooLong` | Choose at most {max} days. | اختر {max} يومًا على الأكثر. | |
| `analytics.chart.asTable` | Show as table | العرض كجدول | |
| `analytics.chart.share` | {n} % | {n}٪ | |
| `analytics.nav.label` | Analytics | التحليلات | |
| `analytics.nav.performance` | Performance | الأداء | |
| `analytics.nav.funnel` | Funnel | مسار المبيعات | |
| `analytics.nav.listings` | Listings | الإعلانات | |
| `analytics.nav.ai` | AI assistant | المساعد الذكي | |
| `analytics.nav.reports` | Reports | التقارير | |
| `analytics.funnel.title` | Funnel | مسار المبيعات | |
| `analytics.funnel.subtitle` | How the organization's leads move from first contact to a deal. | كيف ينتقل عملاء المؤسسة المحتملون من أول تواصل إلى صفقة. | |
| `analytics.funnel.noAccess.title` | The funnel isn't available to you | مسار المبيعات غير متاح لك | |
| `analytics.funnel.noAccess.body` | The organization's managers and viewers see the funnel. | يرى مديرو المؤسسة ومشاهدوها مسار المبيعات. | |
| `analytics.funnel.stages.title` | Stages | المراحل | |
| `analytics.funnel.stages.help` | All time, every lead of the organization; refreshed every few minutes. Each stage counts something of its own, so a later stage can be larger than an earlier one. | منذ البداية، لكل العملاء المحتملين في المؤسسة؛ يُحدَّث كل بضع دقائق. كل مرحلة تعدّ شيئًا خاصًا بها، لذا قد تكون مرحلة لاحقة أكبر من سابقتها. | |
| `analytics.funnel.stages.total` | Leads | العملاء المحتملون | |
| `analytics.funnel.stages.overall` | Deals per lead | الصفقات لكل عميل محتمل | |
| `analytics.funnel.stages.overallHint` | Locked or released deals as a share of all leads | الصفقات المقفلة أو المحرَّرة كنسبة من كل العملاء المحتملين | |
| `analytics.funnel.stages.empty` | No leads yet. | لا يوجد عملاء محتملون بعد. | |
| `analytics.funnel.stages.caption` | Funnel stages | مراحل مسار المبيعات | |
| `analytics.funnel.stages.col.stage` | Stage | المرحلة | |
| `analytics.funnel.stages.col.count` | Count | العدد | |
| `analytics.funnel.stages.col.share` | Of all leads | من كل العملاء المحتملين | |
| `analytics.funnel.stages.col.bar` | Share | النسبة | |
| `analytics.funnel.stages.name.Discover` | All leads | كل العملاء المحتملين | |
| `analytics.funnel.stages.name.Qualify` | Warm or qualified | مهتمون أو مؤهَّلون | |
| `analytics.funnel.stages.name.Verify` | Past the assistant | تجاوزوا المساعد | |
| `analytics.funnel.stages.name.Connect` | With an agent | مع وكيل | |
| `analytics.funnel.stages.name.Negotiate` | Qualified | مؤهَّلون | |
| `analytics.funnel.stages.name.Transact` | Deals | الصفقات | |
| `analytics.funnel.stages.about.Discover` | Every lead of the organization. | كل عميل محتمل في المؤسسة. | |
| `analytics.funnel.stages.about.Qualify` | Leads marked warm or qualified. | عملاء محتملون مصنَّفون مهتمين أو مؤهَّلين. | |
| `analytics.funnel.stages.about.Verify` | Leads no longer waiting in the assistant's queue. | عملاء محتملون لم يعودوا ينتظرون في قائمة المساعد. | |
| `analytics.funnel.stages.about.Connect` | Leads assigned to an agent, or closed. | عملاء محتملون مسنَدون إلى وكيل، أو مغلَقون. | |
| `analytics.funnel.stages.about.Negotiate` | Leads marked qualified. | عملاء محتملون مصنَّفون مؤهَّلين. | |
| `analytics.funnel.stages.about.Transact` | Token deals locked or released on the organization's listings (counted per deal, not per lead). | صفقات العربون المقفلة أو المحرَّرة على إعلانات المؤسسة (تُعدّ لكل صفقة لا لكل عميل). | |
| `analytics.funnel.leads.title` | Leads | العملاء المحتملون | |
| `analytics.funnel.leads.help` | All time. | منذ البداية. | |
| `analytics.funnel.leads.total` | Leads | العملاء المحتملون | |
| `analytics.funnel.leads.hot` | Hot leads | عملاء محتملون ساخنون | |
| `analytics.funnel.leads.hotHint` | Score 70 or more | تقييم 70 أو أكثر | |
| `analytics.funnel.leads.score` | Average score | متوسط التقييم | |
| `analytics.funnel.leads.scoreHint` | Out of 100 | من 100 | |
| `analytics.funnel.leads.byStatus` | Leads by status | العملاء المحتملون حسب الحالة | |
| `analytics.funnel.leads.byIntent` | Leads by what they want | العملاء المحتملون حسب ما يريدون | |
| `analytics.funnel.leads.bySource` | Leads by source | العملاء المحتملون حسب المصدر | |
| `analytics.funnel.leads.none` | Nothing yet. | لا شيء بعد. | |
| `analytics.funnel.leads.unset` | Not set | غير محدد | |
| `analytics.funnel.deals.title` | Deals | الصفقات | |
| `analytics.funnel.deals.help` | Token deals on the organization's listings, all time. | صفقات العربون على إعلانات المؤسسة، منذ البداية. | |
| `analytics.funnel.deals.total` | Deals | الصفقات | |
| `analytics.funnel.deals.completed` | Completed | مكتملة | |
| `analytics.funnel.deals.completedHint` | Released to the seller | حُرِّرت للبائع | |
| `analytics.funnel.deals.expired` | Expired | منتهية | |
| `analytics.funnel.deals.disputed` | Disputed | متنازع عليها | |
| `analytics.funnel.deals.byStatus` | Deals by status | الصفقات حسب الحالة | |
| `analytics.funnel.deals.confirm` | Average time from start to confirmed payment: {time} | متوسط الوقت من البدء حتى تأكيد الدفع: {time} | |
| `analytics.funnel.deals.none` | No deals yet. | لا توجد صفقات بعد. | |
| `analytics.funnel.deals.status.initiated` | Started | بدأت | |
| `analytics.funnel.deals.status.locked` | Locked | مقفلة | |
| `analytics.funnel.deals.status.released` | Released | محرَّرة | |
| `analytics.funnel.deals.status.cancelled` | Cancelled | ملغاة | |
| `analytics.funnel.deals.status.disputed` | Disputed | متنازع عليها | |
| `analytics.funnel.deals.status.expired` | Expired | منتهية | |
| `analytics.listings.title` | Listing performance | أداء الإعلانات | |
| `analytics.listings.subtitle.team` | How the organization's listings did in search results over a period. | كيف ظهرت إعلانات المؤسسة في نتائج البحث خلال فترة. | |
| `analytics.listings.subtitle.self` | How your listings did in search results over a period. | كيف ظهرت إعلاناتك في نتائج البحث خلال فترة. | |
| `analytics.listings.noAccess.title` | Listing performance isn't available to you | أداء الإعلانات غير متاح لك | |
| `analytics.listings.noAccess.body` | Managers, viewers and agents of the organization see listing performance. | يرى مديرو المؤسسة ومشاهدوها ووكلاؤها أداء الإعلانات. | |
| `analytics.listings.perfTitle` | Listings over the period | الإعلانات خلال الفترة | |
| `analytics.listings.figure.impressions` | Shown in results | ظهرت في النتائج | |
| `analytics.listings.figure.detail_views` | Opened | فُتحت | |
| `analytics.listings.figure.saves` | Saved | حُفظت | |
| `analytics.listings.figure.enquiries` | Enquiries | الاستفسارات | |
| `analytics.listings.about.impressions` | Times shown in search results | مرات الظهور في نتائج البحث | |
| `analytics.listings.about.detail_views` | Times the listing was opened | مرات فتح الإعلان | |
| `analytics.listings.about.saves` | Times saved | مرات الحفظ | |
| `analytics.listings.about.enquiries` | Enquiries received | الاستفسارات الواردة | |
| `analytics.listings.table.title` | Listings | الإعلانات | |
| `analytics.listings.table.count` | {count, plural, =0 {No listings} =1 {1 listing} other {{shown} listings}} with activity or live now | {count, plural, =0 {لا توجد إعلانات} =1 {إعلان واحد} two {إعلانان} few {{shown} إعلانات} many {{shown} إعلانًا} other {{shown} إعلان}} بنشاط أو منشورة الآن | |
| `analytics.listings.table.help` | Listings with activity in the period or live now. | الإعلانات التي لها نشاط في الفترة أو المنشورة الآن. | |
| `analytics.listings.table.empty` | No listings with activity in this period. | لا توجد إعلانات لها نشاط في هذه الفترة. | |
| `analytics.listings.sort` | Most | الأكثر | |
| `analytics.listings.sortBy.impressions` | Shown in results | ظهورًا في النتائج | |
| `analytics.listings.sortBy.detail_views` | Opened | فتحًا | |
| `analytics.listings.sortBy.saves` | Saved | حفظًا | |
| `analytics.listings.sortBy.enquiries` | Enquiries | استفسارات | |
| `analytics.listings.col.listing` | Listing | الإعلان | |
| `analytics.listings.col.status` | Status | الحالة | |
| `analytics.listings.card` | Shown {impressions} · opened {opened} · saved {saves} · enquiries {enquiries} | ظهر {impressions} · فُتح {opened} · حُفظ {saves} · استفسارات {enquiries} | |
| `analytics.listings.open` | {title} — open its insights | {title} — افتح مؤشراته | |
| `analytics.listings.pager.label` | Pages | الصفحات | |
| `analytics.listings.pager.summary` | Page {page} of {pages} | الصفحة {page} من {pages} | |
| `analytics.listings.pager.previous` | Previous | السابق | |
| `analytics.listings.pager.next` | Next | التالي | |
| `analytics.listings.inventory.title` | Listings now | الإعلانات الآن | |
| `analytics.listings.inventory.help` | The organization's active listings today (not for the period). | إعلانات المؤسسة النشطة اليوم (لا ترتبط بالفترة). | |
| `analytics.listings.inventory.total` | Active listings | الإعلانات النشطة | |
| `analytics.listings.inventory.verified` | Verified | موثَّقة | |
| `analytics.listings.inventory.installments` | Offer installments | تتيح التقسيط | |
| `analytics.listings.inventory.byType` | By type | حسب النوع | |
| `analytics.listings.inventory.byLegal` | By verification | حسب التوثيق | |
| `analytics.listings.inventory.byCity` | By city (top 8) | حسب المدينة (أعلى 8) | |
| `analytics.listings.inventory.none` | No listings yet. | لا توجد إعلانات بعد. | |
| `analytics.listings.inventory.unset` | Not set | غير محدد | |
| `analytics.ai.title` | AI assistant | المساعد الذكي | |
| `analytics.ai.subtitle` | How the organization's AI assistant is doing and what it costs. | كيف يعمل المساعد الذكي للمؤسسة وكم يكلّف. | |
| `analytics.ai.noAccess.title` | The AI assistant's figures aren't available to you | أرقام المساعد الذكي غير متاحة لك | |
| `analytics.ai.noAccess.body` | The organization's owners, admins and viewers see them. | يراها مالكو المؤسسة ومسؤولوها ومشاهدوها. | |
| `analytics.ai.budget.title` | Last 24 hours | آخر 24 ساعة | |
| `analytics.ai.budget.help` | Tokens the assistant used in the last 24 hours, against your plan's limit. | الرموز التي استخدمها المساعد في آخر 24 ساعة مقابل حد خطتك. | |
| `analytics.ai.budget.used` | {used} of {limit} tokens | {used} من {limit} رمز | |
| `analytics.ai.budget.meter` | Share of the 24-hour token limit used | نسبة ما استُخدم من حد الرموز لـ 24 ساعة | |
| `analytics.ai.budget.state.ok` | Normal | طبيعي | |
| `analytics.ai.budget.state.warning` | Near the limit | قريب من الحد | |
| `analytics.ai.budget.state.throttled` | Holding back | يتمهّل | |
| `analytics.ai.budget.state.hard_limit` | Limit reached | بلغ الحد | |
| `analytics.ai.budget.about.ok` | The assistant answers normally. | يجيب المساعد بشكل طبيعي. | |
| `analytics.ai.budget.about.warning` | Over 80 % of the limit. From 95 % the assistant answers with a short standard message instead of a full reply. | تجاوز 80 % من الحد. من 95 % يجيب المساعد برسالة قياسية قصيرة بدل الرد الكامل. | |
| `analytics.ai.budget.about.throttled` | Over 95 % of the limit: the assistant answers with a short standard message until usage drops. | تجاوز 95 % من الحد: يجيب المساعد برسالة قياسية قصيرة حتى ينخفض الاستخدام. | |
| `analytics.ai.budget.about.hard_limit` | The limit is reached: the assistant answers with a short standard message until usage drops. Your team can still reply in the inbox. | بلغ الحد: يجيب المساعد برسالة قياسية قصيرة حتى ينخفض الاستخدام. لا يزال فريقك قادرًا على الرد من صندوق الوارد. | |
| `analytics.ai.period.title` | Conversations and cost | المحادثات والتكلفة | |
| `analytics.ai.period.help` | What the assistant did in the period and what it cost. | ما قام به المساعد خلال الفترة وكم كلّف. | |
| `analytics.ai.period.adminsOnly` | Conversations, costs and tokens for a period are shown to the organization's owners and admins. | تُعرض المحادثات والتكاليف والرموز لفترة على مالكي المؤسسة ومسؤوليها. | |
| `analytics.ai.period.days` | {range} · days in UTC | {range} · الأيام بتوقيت UTC | |
| `analytics.ai.period.conversations` | Conversations | المحادثات | |
| `analytics.ai.period.turns` | {n} replies | {n} ردود | |
| `analytics.ai.period.qualified` | Leads qualified | عملاء محتملون مؤهَّلون | |
| `analytics.ai.period.perConversation` | Cost per conversation | التكلفة لكل محادثة | |
| `analytics.ai.period.perQualified` | Cost per qualified lead | التكلفة لكل عميل مؤهَّل | |
| `analytics.ai.period.total` | {amount} in all | {amount} إجمالًا | |
| `analytics.ai.period.noCost` | No priced replies in this period | لا توجد ردود مسعّرة في هذه الفترة | |
| `analytics.ai.period.unpriced` | {count, plural, one {1 reply has} other {{shown} replies have}} no price, so the costs are incomplete. | {count, plural, one {ردّ واحد بلا سعر} two {ردّان بلا سعر} few {{shown} ردود بلا سعر} many {{shown} ردًا بلا سعر} other {{shown} ردّ بلا سعر}}، لذا التكاليف غير مكتملة. | |
| `analytics.ai.period.byCurrency` | Cost by currency | التكلفة حسب العملة | |
| `analytics.ai.period.col.currency` | Currency | العملة | |
| `analytics.ai.period.col.total` | Total | الإجمالي | |
| `analytics.ai.period.perDay` | Replies per day | الردود يوميًا | |
| `analytics.ai.period.perDayHelp` | Every reply the assistant made, in UTC days. | كل رد قدّمه المساعد، بأيام UTC. | |
| `analytics.ai.period.turnsLabel` | Replies | الردود | |
| `analytics.ai.period.noTurns` | The assistant didn't reply in this period. | لم يرد المساعد في هذه الفترة. | |
| `analytics.ai.period.fallback` | Standard message instead | رسالة قياسية بدلًا من ذلك | |
| `analytics.ai.period.guarded` | Held back for safety | حُجب للسلامة | |
| `analytics.ai.period.grounding` | Not supported by listings | غير مدعوم بالإعلانات | |
| `analytics.ai.period.failed` | Failed | فشل | |
| `analytics.ai.period.share` | {pct} of replies | {pct} من الردود | |
| `analytics.ai.period.tokens.title` | Tokens | الرموز | |
| `analytics.ai.period.tokens.help` | Model calls in the period and how often a saved answer was reused. | استدعاءات النموذج خلال الفترة وعدد مرات إعادة استخدام إجابة محفوظة. | |
| `analytics.ai.period.tokens.calls` | Model calls | استدعاءات النموذج | |
| `analytics.ai.period.tokens.in` | Tokens in | الرموز الداخلة | |
| `analytics.ai.period.tokens.out` | Tokens out | الرموز الخارجة | |
| `analytics.ai.period.tokens.cache` | Saved answers reused | إجابات محفوظة أُعيد استخدامها | |
| `analytics.ai.period.tokens.cacheValue` | {pct} ({n}) | {pct} ({n}) | |
| `analytics.ai.period.tokens.saved` | Saved by reused answers | وُفّر بإعادة الاستخدام | |
| `analytics.ai.period.tokens.cached` | Cached tokens | رموز مخزّنة | |
| `analytics.ai.period.tokens.reuseUnavailable` | How often saved answers were reused can't be shown right now. | لا يمكن عرض عدد مرات إعادة استخدام الإجابات المحفوظة الآن. | |
| `analytics.ai.leads.title` | Leads now | العملاء المحتملون الآن | |
| `analytics.ai.leads.help` | The organization's leads today (not for the period). | العملاء المحتملون للمؤسسة اليوم (لا يرتبط بالفترة). | |
| `analytics.ai.leads.withConvos` | Leads in conversation | عملاء في محادثة | |
| `analytics.ai.leads.ofLeads` | of {n} leads | من {n} عميل محتمل | |
| `analytics.ai.leads.success` | Conversation success | نجاح المحادثات | |
| `analytics.ai.leads.successHint` | Leads in conversation now qualified or hot | عملاء في محادثة أصبحوا مؤهَّلين أو ساخنين | |
| `analytics.ai.leads.hot` | Hot leads | عملاء ساخنون | |
| `analytics.ai.leads.hotHint` | Score 70 or more | تقييم 70 أو أكثر | |
| `analytics.ai.leads.waiting` | Waiting for a person | بانتظار شخص | |
| `analytics.ai.leads.waitingHint` | In the organization's queue, no agent yet | في قائمة المؤسسة، دون وكيل بعد | |
| `analytics.ai.leads.withAgent` | With an agent | مع وكيل | |
| `analytics.ai.leads.newWeek` | New in the last 7 days | جدد خلال آخر 7 أيام | |
| `analytics.ai.leads.recent.title` | Latest messages | أحدث الرسائل | |
| `analytics.ai.leads.recent.help` | The newest messages from leads. | أحدث الرسائل من العملاء المحتملين. | |
| `analytics.ai.leads.recent.empty` | No messages yet. | لا توجد رسائل بعد. | |
| `analytics.ai.leads.recent.unnamed` | Unnamed lead | عميل بلا اسم | |
| `analytics.ai.wa.title` | WhatsApp AI tokens by month | رموز واتساب الذكية حسب الشهر | |
| `analytics.ai.wa.help` | {n} this month · {total} over six months | {n} هذا الشهر · {total} خلال ستة أشهر | |
| `analytics.ai.wa.tokens` | Tokens | الرموز | |
| `analytics.ai.wa.empty` | No WhatsApp AI tokens in the last six months. | لا توجد رموز واتساب ذكية في آخر ستة أشهر. | |
| `analytics.reports.title` | Reports | التقارير | |
| `analytics.reports.subtitle` | Ask for a report, download your organization's data and read its monthly reports. | اطلب تقريرًا ونزّل بيانات مؤسستك واقرأ تقاريرها الشهرية. | |
| `analytics.reports.noAccess.title` | Reports aren't available to you | التقارير غير متاحة لك | |
| `analytics.reports.noAccess.body` | The organization's owners, admins, managers and viewers use them. | يستخدمها مالكو المؤسسة ومسؤولوها ومديروها ومشاهدوها. | |
| `analytics.reports.listing.placeholder` | Choose a listing | اختر إعلانًا | |
| `analytics.reports.listing.search` | Search by title, reference or place | ابحث بالعنوان أو المرجع أو المكان | |
| `analytics.reports.listing.none` | No listings found. | لا توجد إعلانات. | |
| `analytics.reports.listing.clear` | Clear the listing | امسح الإعلان | |
| `analytics.reports.export.title` | Export data | تصدير البيانات | |
| `analytics.reports.export.help` | Download the organization's leads or listings as a CSV file you can open in a spreadsheet. | نزّل العملاء المحتملين أو الإعلانات للمؤسسة كملف CSV يُفتح في جدول بيانات. | |
| `analytics.reports.export.what` | Data | البيانات | |
| `analytics.reports.export.type.leads_csv` | Leads | العملاء المحتملون | |
| `analytics.reports.export.type.listings_csv` | Listings | الإعلانات | |
| `analytics.reports.export.status` | Status | الحالة | |
| `analytics.reports.export.allStatuses` | All statuses | كل الحالات | |
| `analytics.reports.export.from` | Created from | أُنشئ من | |
| `analytics.reports.export.to` | Created until | أُنشئ حتى | |
| `analytics.reports.export.daysHelp` | Days in UTC. Leave empty for all. | الأيام بتوقيت UTC. اتركه فارغًا للكل. | |
| `analytics.reports.export.privacyLeads` | The file has people's names and phone numbers (not of those who asked to hide them). It is made now and goes only to you; every download is recorded in the organization's log. | يحتوي الملف على أسماء الأشخاص وأرقام هواتفهم (إلا من طلب إخفاءها). يُعد الآن ويصل إليك وحدك، وكل تنزيل يُسجَّل في سجل المؤسسة. | |
| `analytics.reports.export.privacyListings` | The file is made now and goes only to you; every download is recorded in the organization's log. | يُعد الملف الآن ويصل إليك وحدك، وكل تنزيل يُسجَّل في سجل المؤسسة. | |
| `analytics.reports.export.submit` | Download CSV | تنزيل CSV | |
| `analytics.reports.export.done` | {type} downloaded. You can download it again from your reports. | تم تنزيل {type}. يمكنك تنزيله مجددًا من تقاريرك. | |
| `analytics.reports.export.error.day` | Enter a date. | أدخل تاريخًا. | |
| `analytics.reports.export.error.order` | Choose a day on or after the first day. | اختر يومًا في اليوم الأول أو بعده. | |
| `analytics.reports.export.error.refused` | Only the organization's owners and admins can export its data. | يصدّر بيانات المؤسسة مالكوها ومسؤولوها فقط. | |
| `analytics.reports.export.error.throttled` | Too many requests. Try again in a little while. | طلبات كثيرة. حاول بعد قليل. | |
| `analytics.reports.mine.title` | Your reports | تقاريرك | |
| `analytics.reports.mine.help` | Reports you asked for, in every organization you belong to, newest first (up to 50). The list refreshes while a report is being made. | التقارير التي طلبتها في كل مؤسساتك، الأحدث أولًا (حتى 50). تتحدث القائمة أثناء إعداد تقرير. | |
| `analytics.reports.mine.empty` | No reports yet | لا توجد تقارير بعد | |
| `analytics.reports.mine.emptyHelp` | Reports you ask for appear here. | تظهر هنا التقارير التي تطلبها. | |
| `analytics.reports.monthly.title` | Monthly reports | التقارير الشهرية | |
| `analytics.reports.monthly.help` | A summary of the organization's month, made at the start of each month for the month before. | ملخص شهر المؤسسة، يُعد في بداية كل شهر عن الشهر السابق. | |
| `analytics.reports.monthly.empty` | No monthly reports yet | لا توجد تقارير شهرية بعد | |
| `analytics.reports.monthly.emptyHelp` | The first one is made at the start of next month. | يُعد الأول في بداية الشهر القادم. | |
| `analytics.reports.monthly.col.month` | Month | الشهر | |
| `analytics.reports.monthly.col.state` | State | الحالة | |
| `analytics.reports.monthly.col.file` | File | الملف | |
| `analytics.reports.monthly.open` | Open PDF | افتح PDF | |
| `analytics.reports.monthly.openOf` | for {month} | لشهر {month} | |

## Listing form and market details (what a UAE organization fills in) (128)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `listings.form.purpose` | Purpose | الغرض | |
| `listings.form.category` | Category | الفئة | |
| `listings.form.subtype` | Type | النوع | |
| `listings.form.notSet` | Not set | غير محدد | |
| `listings.form.title` | Title | العنوان | |
| `listings.form.titleHelp` | Clients see this first. Mention size, type and area. | أول ما يراه العملاء. اذكر المساحة والنوع والمنطقة. | |
| `listings.form.titlePlaceholderSale` | e.g. 10 marla house in DHA Phase 5 | مثال: فيلا 4 غرف في دبي هيلز | |
| `listings.form.titlePlaceholderRent` | e.g. 2 bed apartment for rent in Gulberg | مثال: شقة غرفتين للإيجار في مرسى دبي | |
| `listings.form.city` | City | المدينة | |
| `listings.form.area` | Area or society | المنطقة أو المجمع | |
| `listings.form.areaHelp` | Pick from the list so clients searching the area find it. If it isn't there, use what you typed. | اختر من القائمة ليجده العملاء الذين يبحثون في المنطقة. إن لم تجدها فاستخدم ما كتبته. | |
| `listings.form.pick` | Choose… | اختر… | |
| `listings.form.searchCity` | Search cities | ابحث عن المدن | |
| `listings.form.searchArea` | Search areas and societies | ابحث عن المناطق والمجمعات | |
| `listings.form.typeTwo` | Type at least 2 letters | اكتب حرفين على الأقل | |
| `listings.form.noPlaces` | No matching places | لا توجد أماكن مطابقة | |
| `listings.form.useTyped` | Not in our list — use as typed | غير موجود في قائمتنا — استخدمه كما كُتب | |
| `listings.form.typedNote` | This area isn't in our list yet; we'll match it to the map later. | هذه المنطقة ليست في قائمتنا بعد؛ سنطابقها مع الخريطة لاحقًا. | |
| `listings.form.size` | Size | المساحة | |
| `listings.form.unit` | Unit | الوحدة | |
| `listings.form.bedrooms` | Bedrooms | غرف النوم | |
| `listings.form.bathrooms` | Bathrooms | الحمّامات | |
| `listings.form.parking` | Parking spaces | مواقف السيارات | |
| `listings.form.floor` | Floor | الطابق | |
| `listings.form.totalFloors` | Floors in building | عدد طوابق المبنى | |
| `listings.form.yearBuilt` | Year built | سنة البناء | |
| `listings.form.furnished` | Furnishing | التأثيث | |
| `listings.form.furnishedOpt.furnished` | Furnished | مفروش | |
| `listings.form.furnishedOpt.semi_furnished` | Semi-furnished | مفروش جزئيًا | |
| `listings.form.furnishedOpt.unfurnished` | Unfurnished | غير مفروش | |
| `listings.form.construction` | Construction | حالة البناء | |
| `listings.form.constructionOpt.ready` | Ready | جاهز | |
| `listings.form.constructionOpt.under_construction` | Under construction | قيد الإنشاء | |
| `listings.form.constructionOpt.builder` | New from builder | جديد من المطوّر | |
| `listings.form.pets` | Pets allowed | يُسمح بالحيوانات الأليفة | |
| `listings.form.yes` | Yes | نعم | |
| `listings.form.no` | No | لا | |
| `listings.form.amenities` | Amenities | المرافق | |
| `listings.form.amenitiesHelp` | Choose everything the property has. | اختر كل ما يتوفر في العقار. | |
| `listings.form.pickAmenities` | Choose amenities | اختر المرافق | |
| `listings.form.searchAmenities` | Search amenities | ابحث عن المرافق | |
| `listings.form.description` | Description | الوصف | |
| `listings.form.descriptionHelp` | Plain text. Describe the property, the area and what's nearby. | نص عادي. صِف العقار والمنطقة وما حولها. | |
| `listings.form.onRequest` | Price on request | السعر عند الطلب | |
| `listings.form.onRequestHelp` | Clients ask you for the price instead of seeing it. | يسألك العملاء عن السعر بدلًا من رؤيته. | |
| `listings.form.price` | Price | السعر | |
| `listings.form.rent` | Rent | الإيجار | |
| `listings.form.priceHelp` | Whole amount, no commas needed. | المبلغ كاملًا، دون فواصل. | |
| `listings.form.priceType` | Price is | السعر | |
| `listings.form.priceTypeOpt.total` | Total | إجمالي | |
| `listings.form.priceTypeOpt.per_month` | Per month | شهريًا | |
| `listings.form.priceTypeOpt.per_year` | Per year | سنويًا | |
| `listings.form.priceTypeOpt.per_sqm` | Per m² | لكل م² | |
| `listings.form.negotiable` | Price is negotiable | السعر قابل للتفاوض | |
| `listings.form.deposit` | Security deposit | مبلغ التأمين | |
| `listings.form.serviceCharge` | Service charge | رسوم الخدمة | |
| `listings.form.serviceChargeHelp` | Maintenance or community fee, if any. | رسوم الصيانة أو المجتمع، إن وجدت. | |
| `listings.form.errors.required` | Required. | مطلوب. | |
| `listings.form.errors.tooLong` | Too long. | طويل جدًا. | |
| `listings.form.errors.positive` | Must be more than 0. | يجب أن يكون أكبر من 0. | |
| `listings.form.errors.year` | Enter a year between 1800 and ten years from now. | أدخل سنة بين 1800 وعشر سنوات من الآن. | |
| `listings.form.errors.floorAboveTotal` | Can't be above the number of floors. | لا يمكن أن يتجاوز عدد الطوابق. | |
| `listings.form.errors.salePeriodic` | A sale price can't be per month or per year. | لا يمكن أن يكون سعر البيع شهريًا أو سنويًا. | |
| `listings.form.errors.invalid` | Check this value. | تحقق من هذه القيمة. | |
| `listings.form.agent` | Agent | الوكيل | |
| `listings.form.agentHelp` | The person responsible for this listing. In the UAE, their licence number is needed to publish. | المسؤول عن هذا الإعلان. في الإمارات، يلزم رقم ترخيصه للنشر. | |
| `listings.form.agentGone` | An agent no longer in the team | وكيل لم يعد ضمن الفريق | |
| `listings.attributes.title` | Market details · {market} | تفاصيل السوق · {market} | |
| `listings.attributes.body` | Details buyers and tenants in this market expect. Leave anything you don't know as Not set. | تفاصيل يتوقعها المشترون والمستأجرون في هذا السوق. اترك ما لا تعرفه على "غير محدد". | |
| `listings.attributes.licenceTitle` | Publishing in {market} needs licence numbers | النشر في {market} يتطلب أرقام ترخيص | |
| `listings.attributes.licenceBody` | Besides the permit below, the listing's agent and agency need these numbers in their profiles: {items}. | إلى جانب التصريح أدناه، يجب أن تتضمن ملفات وكيل الإعلان والوكالة هذه الأرقام: {items}. | |
| `listings.attributes.notSet` | Not set | غير محدد | |
| `listings.attributes.yes` | Yes | نعم | |
| `listings.attributes.no` | No | لا | |
| `listings.attributes.requiredShort` | needed to publish | مطلوب للنشر | |
| `listings.attributes.requiredToPublish` | Needed before this listing can be published, e.g. {example}. | مطلوب قبل نشر هذا الإعلان، مثل {example}. | |
| `listings.attributes.range` | From {min} to {max}. | من {min} إلى {max}. | |
| `listings.attributes.atLeast` | {min} or more. | {min} أو أكثر. | |
| `listings.attributes.unknownTitle` | Other saved details | تفاصيل محفوظة أخرى | |
| `listings.attributes.unknownBody` | Saved earlier but not part of this market's details. The server decides whether they can stay. | حُفظت سابقًا لكنها ليست من تفاصيل هذا السوق. يقرر الخادم إن كان يمكن إبقاؤها. | |
| `listings.attributes.errors.notInMarket` | Not a detail of this market. | ليست من تفاصيل هذا السوق. | |
| `listings.attributes.errors.bool` | Choose yes or no. | اختر نعم أو لا. | |
| `listings.attributes.errors.enum` | Choose one of the options. | اختر أحد الخيارات. | |
| `listings.attributes.errors.string` | Enter text. | أدخل نصًا. | |
| `listings.attributes.errors.tooLong` | At most {maxLength} characters. | {maxLength} حرفًا كحد أقصى. | |
| `listings.attributes.errors.pattern` | This format isn't accepted — use letters, digits or the characters shown in the example. | هذه الصيغة غير مقبولة — استخدم حروفًا أو أرقامًا أو الرموز الموضحة في المثال. | |
| `listings.attributes.errors.number` | Enter a number. | أدخل رقمًا. | |
| `listings.attributes.errors.integer` | Enter a whole number. | أدخل عددًا صحيحًا. | |
| `listings.attributes.errors.min` | Must be at least {min}. | يجب ألا يقل عن {min}. | |
| `listings.attributes.errors.max` | Must be at most {max}. | يجب ألا يزيد عن {max}. | |
| `listings.attributes.errors.invalid` | Check this value. | تحقق من هذه القيمة. | |
| `listings.attributes.labels.possession` | — | الحيازة | |
| `listings.attributes.labels.corner` | — | قطعة زاوية | |
| `listings.attributes.labels.park_facing` | — | مطلة على حديقة | |
| `listings.attributes.labels.main_road` | — | على شارع رئيسي | |
| `listings.attributes.labels.plot_number` | — | رقم القطعة / المنزل | |
| `listings.attributes.labels.block` | — | البلوك / المرحلة | |
| `listings.attributes.labels.society_approval` | — | موافقة الجمعية (LDA/CDA/RDA) | |
| `listings.attributes.labels.rera_permit_number` | — | رقم تصريح RERA / Trakheesi | |
| `listings.attributes.labels.broker_orn` | — | رقم ORN للوسيط | |
| `listings.attributes.labels.freehold` | — | تملك حر | |
| `listings.attributes.labels.chiller_free` | — | تبريد مجاني | |
| `listings.attributes.labels.rent_cheques` | — | عدد شيكات الإيجار | |
| `listings.attributes.labels.epc_rating` | — | تصنيف كفاءة الطاقة (EPC) | |
| `listings.attributes.labels.tenure` | — | نوع الملكية | |
| `listings.attributes.labels.lease_years_remaining` | — | السنوات المتبقية في عقد الانتفاع | |
| `listings.attributes.labels.council_tax_band` | — | فئة ضريبة المجلس المحلي | |
| `listings.attributes.labels.ground_rent` | — | إيجار الأرض السنوي | |
| `listings.attributes.labels.hoa_fee_monthly` | — | رسوم جمعية الملاك الشهرية (HOA) | |
| `listings.attributes.labels.property_tax_year` | — | الضريبة العقارية السنوية | |
| `listings.attributes.labels.lot_size_acres` | — | مساحة الأرض (فدان) | |
| `listings.attributes.labels.mls_number` | — | رقم MLS | |
| `listings.attributes.labels.garage_spaces` | — | مواقف الكراج | |
| `listings.attributes.labels.basement` | — | قبو | |
| `listings.attributes.labels.condo_fee_monthly` | — | رسوم صيانة الشقة الشهرية | |
| `listings.attributes.labels.parking_included` | — | يشمل موقف سيارة | |
| `listings.attributes.labels.locker` | — | خزانة تخزين | |
| `listings.attributes.values.possession.available` | — | متاحة | |
| `listings.attributes.values.possession.not_available` | — | غير متاحة | |
| `listings.attributes.values.society_approval.approved` | — | معتمدة | |
| `listings.attributes.values.society_approval.pending` | — | قيد الانتظار | |
| `listings.attributes.values.society_approval.unknown` | — | غير معروف | |
| `listings.attributes.values.tenure.freehold` | — | تملك حر | |
| `listings.attributes.values.tenure.leasehold` | — | حق انتفاع طويل الأمد | |
| `listings.attributes.values.tenure.share_of_freehold` | — | حصة في الملكية الحرة | |
| `listings.attributes.values.tenure.commonhold` | — | ملكية مشتركة | |
| `listings.attributes.values.tenure.condominium` | — | ملكية شقة (كوندومينيوم) | |
| `listings.attributes.values.tenure.co_op` | — | ملكية تعاونية | |

## Public listing page: prices and licence numbers (6)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `publicListing.per.per_month` | {price} / month | {price} / شهرياً | |
| `publicListing.per.per_year` | {price} / year | {price} / سنوياً | |
| `publicListing.per.per_sqm` | {price} / m² | {price} / م² | |
| `publicListing.licence.permit` | Permit no. | رقم التصريح | |
| `publicListing.licence.brn` | Agent BRN | BRN الوسيط | |
| `publicListing.licence.orn` | Agency ORN | ORN الوكالة | |
