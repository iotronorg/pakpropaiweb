# Arabic copy review — UAE launch

Prepared in frontend session 56 (FE‑ANL‑007) for the Arabic reviewer the owner appoints. All of this text was written by Claude and **has not been read by a native speaker**. Phase 6 asks for a sign‑off before the UAE launch.

**1313 texts.** Sections from "Analytics: texts added since session 56" on were added in session 68 (2026‑12‑11), "Enquiry threads" in session 69, "Team: agent applications" in session 76 (2026‑12‑12), "Integrations: why a test failed" in session 77 (`noneBody` reworded), "Platform admins without a role" in session 78. The rest of the interface is tracked as KI‑FE‑013.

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
| `analytics.reports.mine.help` | Reports you asked for in this organization, newest first (up to 50). The list refreshes while a report is being made. | التقارير التي طلبتها في هذه المؤسسة، الأحدث أولًا (حتى 50). تُحدَّث القائمة أثناء إعداد تقرير. | |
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

## Analytics: texts added since session 56 (33)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `analytics.funnel.period.title` | From lead to won | من العميل المحتمل إلى الصفقة | |
| `analytics.funnel.period.help` | Leads created in the period and how far each one got. A lead counts at every step up to the furthest it reached, so each step is part of the one before. | العملاء المحتملون الذين أُنشئوا في الفترة ومدى تقدّم كل منهم. يُحتسب العميل في كل خطوة حتى أبعد خطوة بلغها، لذا كل خطوة جزء من التي قبلها. | |
| `analytics.funnel.period.range` | Leads created {range} | العملاء المحتملون المُنشأون {range} | |
| `analytics.funnel.period.empty` | No leads were created in this period. | لم يُنشأ أي عميل محتمل في هذه الفترة. | |
| `analytics.funnel.period.caption` | Leads of the period by step | عملاء الفترة حسب الخطوة | |
| `analytics.funnel.period.col.step` | Step | الخطوة | |
| `analytics.funnel.period.col.count` | Leads | العملاء | |
| `analytics.funnel.period.col.ofPrevious` | Of the step before | من الخطوة السابقة | |
| `analytics.funnel.period.col.ofFirst` | Of all leads | من كل العملاء | |
| `analytics.funnel.period.col.bar` | Share | النسبة | |
| `analytics.funnel.period.step.leads` | Leads | العملاء المحتملون | |
| `analytics.funnel.period.step.qualified` | Qualified | مؤهَّل | |
| `analytics.funnel.period.step.viewing` | Viewing | معاينة | |
| `analytics.funnel.period.step.offer` | Offer | عرض | |
| `analytics.funnel.period.step.won` | Won | صفقة ناجحة | |
| `analytics.funnel.period.about.leads` | Created in the period | أُنشئ في الفترة | |
| `analytics.funnel.period.about.qualified` | Marked warm or qualified | مُعلَّم كمهتم أو مؤهَّل | |
| `analytics.funnel.period.about.viewing` | Had a visit that wasn't cancelled | حصلت له معاينة لم تُلغَ | |
| `analytics.funnel.period.about.offer` | Received an offer | تلقّى عرضًا | |
| `analytics.funnel.period.about.won` | Reached a won stage of the pipeline | بلغ مرحلة ناجحة في خط المبيعات | |
| `analytics.ai.budget.stopped.organization` | The platform has stopped the assistant for your organization | أوقفت المنصة المساعد لمؤسستك | |
| `analytics.ai.budget.stopped.market` | The platform has stopped the assistant in your market | أوقفت المنصة المساعد في سوقك | |
| `analytics.ai.budget.stopped.platform` | The platform has stopped the assistant everywhere | أوقفت المنصة المساعد في كل مكان | |
| `analytics.ai.budget.stopped.since` | Since {when}. Contact support to ask why. | منذ {when}. تواصل مع الدعم لمعرفة السبب. | |
| `analytics.ai.period.chats.title` | Chats | المحادثات | |
| `analytics.ai.period.chats.help` | The organization's WhatsApp chats in the same period. | محادثات واتساب الخاصة بالمؤسسة في الفترة نفسها. | |
| `analytics.ai.period.chats.conversations` | Chats with a message | محادثات فيها رسائل | |
| `analytics.ai.period.chats.messages` | Messages | الرسائل | |
| `analytics.ai.period.chats.inOut` | {in} from clients · {out} sent | {in} من العملاء · {out} مُرسلة | |
| `analytics.ai.period.chats.handoffs` | Asked for a person | طلبوا شخصًا | |
| `analytics.ai.period.chats.handoffsSince` | Counted from 10 December 2026 | تُحتسب منذ 10 ديسمبر 2026 | |
| `analytics.ai.period.chats.takenOver` | Taken over by the team | تولّاها الفريق | |
| `analytics.reports.export.error.status` | That status can't be exported. Choose another one. | لا يمكن تصدير هذه الحالة. اختر حالة أخرى. | |

## Finding listings for a client (114)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `listingSearch.back` | All listings | كل العقارات | |
| `listingSearch.title` | Find listings for a client | ابحث عن عقارات لعميل | |
| `listingSearch.subtitle` | Search the live listings of every agency and seller in your market, best match first. | ابحث في العقارات المعروضة من كل الوكالات والبائعين في سوقك، الأنسب أولًا. | |
| `listingSearch.fromLead` | Find listings for this lead | ابحث عن عقارات لهذا العميل | |
| `listingSearch.describe.label` | What does the client want? | ماذا يريد العميل؟ | |
| `listingSearch.describe.help` | Say the place, the type of property, bedrooms, size and budget. | اذكر المكان ونوع العقار وعدد غرف النوم والمساحة والميزانية. | |
| `listingSearch.describe.placeholder` | e.g. 3 bed house in DHA Phase 5 Lahore under 5 crore | مثال: شقة 2 غرف للإيجار في دبي مارينا حتى 120 ألف | |
| `listingSearch.describe.submit` | Find listings | ابحث عن عقارات | |
| `listingSearch.describe.nothing` | We couldn't read a search in that. Try a place, a type of property or a budget, or use the form below. | لم نتمكن من فهم بحث من هذا النص. جرّب ذكر مكان أو نوع عقار أو ميزانية، أو استخدم النموذج أدناه. | |
| `listingSearch.describe.unread` | Not used in the search: {text} | لم يُستخدم في البحث: {text} | |
| `listingSearch.describe.unreadBody` | Add it in the form below if it matters. | أضفه في النموذج أدناه إن كان مهمًا. | |
| `listingSearch.describe.asPlace` | Search it as a place | ابحث عنه كمكان | |
| `listingSearch.form.title` | Or choose what to look for | أو اختر ما تبحث عنه | |
| `listingSearch.form.place` | City or area | المدينة أو المنطقة | |
| `listingSearch.form.maxPrice` | Max price | أعلى سعر | |
| `listingSearch.form.beds` | Bedrooms | غرف النوم | |
| `listingSearch.form.baths` | Bathrooms | الحمامات | |
| `listingSearch.form.any` | Any | الكل | |
| `listingSearch.form.atLeast` | {count}+ | {count}+ | |
| `listingSearch.form.rentPer.month` | Rent prices are per month. | أسعار الإيجار شهرية. | |
| `listingSearch.form.rentPer.year` | Rent prices are per year. | أسعار الإيجار سنوية. | |
| `listingSearch.form.subtypeHelp` | Choose a category first. | اختر الفئة أولًا. | |
| `listingSearch.form.listed` | Listed | تاريخ العرض | |
| `listingSearch.form.anyTime` | Any time | أي وقت | |
| `listingSearch.form.lastDays` | {count, plural, one {Last # day} other {Last # days}} | {count, plural, one {آخر يوم} two {آخر يومين} few {آخر # أيام} many {آخر # يومًا} other {آخر # يوم}} | |
| `listingSearch.form.minSize` | Min size | أقل مساحة | |
| `listingSearch.form.maxSize` | Max size | أكبر مساحة | |
| `listingSearch.form.sizeRangeError` | Min size can't be more than max size. | لا يمكن أن تكون أقل مساحة أكبر من أكبر مساحة. | |
| `listingSearch.form.near` | Close to | قريب من | |
| `listingSearch.form.nearHelp` | Up to three, where we have map data. | حتى ثلاثة، حيث تتوفر لدينا بيانات الخرائط. | |
| `listingSearch.form.words` | Words in the listing | كلمات في الإعلان | |
| `listingSearch.form.wordsHelp` | Only listings that contain all of these words. | فقط الإعلانات التي تحتوي على كل هذه الكلمات. | |
| `listingSearch.form.verified` | Verified documents only | المستندات الموثّقة فقط | |
| `listingSearch.form.installments` | Can be paid in installments | يمكن الدفع بالتقسيط | |
| `listingSearch.form.pets` | Pets allowed | يُسمح بالحيوانات الأليفة | |
| `listingSearch.form.submit` | Search | بحث | |
| `listingSearch.form.more` | More options | خيارات أكثر | |
| `listingSearch.form.less` | Fewer options | خيارات أقل | |
| `listingSearch.near.school` | School | مدرسة | |
| `listingSearch.near.hospital` | Hospital | مستشفى | |
| `listingSearch.near.metro` | Metro station | محطة مترو | |
| `listingSearch.near.train_station` | Train station | محطة قطار | |
| `listingSearch.near.bus_stop` | Bus stop | موقف حافلات | |
| `listingSearch.near.mosque` | Mosque | مسجد | |
| `listingSearch.near.park` | Park | حديقة | |
| `listingSearch.near.mall` | Mall | مركز تسوق | |
| `listingSearch.near.supermarket` | Supermarket | سوبرماركت | |
| `listingSearch.near.airport` | Airport | مطار | |
| `listingSearch.chip.list` | What you're looking for | ما تبحث عنه | |
| `listingSearch.chip.remove` | Remove: {name} | إزالة: {name} | |
| `listingSearch.chip.upTo` | Up to {value} | حتى {value} | |
| `listingSearch.chip.from` | From {value} | من {value} | |
| `listingSearch.chip.beds` | {count, plural, one {#+ bedroom} other {#+ bedrooms}} | غرف النوم: {count}+ | |
| `listingSearch.chip.baths` | {count, plural, one {#+ bathroom} other {#+ bathrooms}} | الحمامات: {count}+ | |
| `listingSearch.chip.near` | Close to: {place} | قريب من: {place} | |
| `listingSearch.sort.label` | Sort by | الترتيب | |
| `listingSearch.sort.relevance` | Best match | الأنسب | |
| `listingSearch.sort.newest` | Newest | الأحدث | |
| `listingSearch.sort.price_asc` | Price: low to high | السعر: من الأقل | |
| `listingSearch.sort.price_desc` | Price: high to low | السعر: من الأعلى | |
| `listingSearch.start.title` | What are you looking for? | عمّ تبحث؟ | |
| `listingSearch.start.body` | Describe what your client wants, or choose a place, type or budget to see matching listings. | صِف ما يريده عميلك، أو اختر مكانًا أو نوعًا أو ميزانية لعرض العقارات المناسبة. | |
| `listingSearch.results.title` | Results | النتائج | |
| `listingSearch.results.count` | {count, plural, =0 {No listings found} one {# listing found} other {# listings found}} | {count, plural, zero {لا توجد عقارات} one {عقار واحد} two {عقاران} few {# عقارات} many {# عقارًا} other {# عقار}} | |
| `listingSearch.results.searching` | Searching… | جارٍ البحث… | |
| `listingSearch.results.more` | Show more | عرض المزيد | |
| `listingSearch.results.badRange` | A minimum in this search is more than its maximum. Change it in the form. | في هذا البحث حد أدنى أكبر من الحد الأقصى. غيّره في النموذج. | |
| `listingSearch.ambiguous.title` | Several places are called “{place}”. Which one? | توجد عدة أماكن باسم «{place}». أيها تقصد؟ | |
| `listingSearch.unsupported.title` | Not used in the search: {text} | لم يُستخدم في البحث: {text} | |
| `listingSearch.unsupported.protected` | We don't search by who lives in an area or by judgements like “safe”. | لا نبحث بحسب من يسكن المنطقة ولا بأحكام مثل «آمنة». | |
| `listingSearch.unsupported.noData` | We don't have map data for this here. | لا تتوفر لدينا بيانات خرائط لهذا هنا. | |
| `listingSearch.none.title` | No listings match | لا توجد عقارات مطابقة | |
| `listingSearch.none.body` | Remove a condition, or try another place. | أزل أحد الشروط أو جرّب مكانًا آخر. | |
| `listingSearch.none.relax` | Leave out one condition: | استغنِ عن شرط واحد: | |
| `listingSearch.none.drop` | {what} ({count}) | {what} ({count}) | |
| `listingSearch.none.without.price` | Any price | أي سعر | |
| `listingSearch.none.without.bedrooms` | Any bedrooms | أي عدد غرف نوم | |
| `listingSearch.none.without.bathrooms` | Any bathrooms | أي عدد حمامات | |
| `listingSearch.none.without.size` | Any size | أي مساحة | |
| `listingSearch.none.without.amenities` | Any amenities | أي مرافق | |
| `listingSearch.none.without.subtypes` | Any property type | أي نوع عقار | |
| `listingSearch.none.without.furnishing` | Any furnishing | أي حالة فرش | |
| `listingSearch.none.without.completion` | Any construction stage | أي مرحلة إنشاء | |
| `listingSearch.none.without.keywords` | Without the words | بدون الكلمات | |
| `listingSearch.none.without.area` | A wider area | منطقة أوسع | |
| `listingSearch.card.match` | {score}% match | تطابق {score}% | |
| `listingSearch.card.beds` | {count, plural, one {# bedroom} other {# bedrooms}} | غرف النوم: {count} | |
| `listingSearch.card.baths` | {count, plural, one {# bathroom} other {# bathrooms}} | الحمامات: {count} | |
| `listingSearch.card.why` | Why it fits | لماذا يناسب | |
| `listingSearch.card.alsoListed` | {count, plural, one {Also listed by # other lister} other {Also listed by # other listers}} | {count, plural, one {معروض أيضًا لدى معلن آخر} two {معروض أيضًا لدى معلنَين آخرَين} few {معروض أيضًا لدى # معلنين آخرين} many {معروض أيضًا لدى # معلنًا آخر} other {معروض أيضًا لدى # معلن آخر}} | |
| `listingSearch.card.otherLister` | Another lister | معلن آخر | |
| `listingSearch.card.compare` | Compare | مقارنة | |
| `listingSearch.reason.withinBudget` | Within the budget | ضمن الميزانية | |
| `listingSearch.reason.topOfBudget` | Near the top of the budget | قريب من أعلى الميزانية | |
| `listingSearch.reason.bedrooms` | {count, plural, one {# bedroom} other {# bedrooms}} (asked for {asked}+) | غرف النوم: {count} (المطلوب {asked}+) | |
| `listingSearch.reason.size` | Fits the size | المساحة مناسبة | |
| `listingSearch.reason.amenity` | Has: {name} | يتوفر: {name} | |
| `listingSearch.reason.listedToday` | Listed today | عُرض اليوم | |
| `listingSearch.reason.listedDays` | {count, plural, one {Listed # day ago} other {Listed # days ago}} | {count, plural, one {عُرض أمس} two {عُرض قبل يومين} few {عُرض قبل # أيام} many {عُرض قبل # يومًا} other {عُرض قبل # يوم}} | |
| `listingSearch.reason.place` | In {place} | في {place} | |
| `listingSearch.reason.verified` | Documents verified | المستندات موثّقة | |
| `listingSearch.reason.notVerified` | Documents not verified | المستندات غير موثّقة | |
| `listingSearch.reason.disputed` | Legal status is disputed | الوضع القانوني متنازع عليه | |
| `listingSearch.reason.underOffer` | Already under offer | عليه عرض حاليًا | |
| `listingSearch.reason.priceOnRequest` | Price on request | السعر عند الطلب | |
| `listingSearch.reason.areaText` | Area as the lister wrote it, not matched on our map | المنطقة كما كتبها المعلن، غير مطابقة على خريطتنا | |
| `listingSearch.reason.distance` | {km, number} km away | على بعد {km, number} كم | |
| `listingSearch.reason.amenityMissing` | No {name} listed | لا يذكر {name} | |
| `listingSearch.lead.for` | Finding listings for | البحث عن إعلانات لـ | |
| `listingSearch.lead.unnamed` | an unnamed lead | عميل محتمل بلا اسم | |
| `listingSearch.lead.keptCount` | {count, plural, =0 {none kept yet} one {# kept} other {# kept}} | {count, plural, =0 {لم يُحفظ شيء بعد} one {# محفوظ} other {# محفوظة}} | |
| `listingSearch.lead.keep` | Keep for the lead | احفظه للعميل | |
| `listingSearch.lead.kept` | Kept for the lead | محفوظ للعميل | |
| `listingSearch.lead.failed` | Couldn't change the lead's kept listings | تعذّر تغيير الإعلانات المحفوظة للعميل | |

## Comparing listings (40)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `listingCompare.back` | Find listings | البحث عن إعلانات | |
| `listingCompare.title` | Compare listings | مقارنة الإعلانات | |
| `listingCompare.subtitle` | Two to four listings side by side, as each lister described them. | من إعلانين إلى أربعة جنبًا إلى جنب، كما وصفها كل معلِن. | |
| `listingCompare.find` | Find listings | البحث عن إعلانات | |
| `listingCompare.add` | Add a listing | إضافة إعلان | |
| `listingCompare.letter` | Listing {letter} | الإعلان {letter} | |
| `listingCompare.remove` | Remove from the comparison: {title} | إزالة من المقارنة: {title} | |
| `listingCompare.onlyDifferent` | Only what differs | الاختلافات فقط | |
| `listingCompare.noDifference` | These listings say the same about everything in the table. | هذه الإعلانات متطابقة في كل ما في الجدول. | |
| `listingCompare.start.title` | Choose listings to compare | اختر إعلانات للمقارنة | |
| `listingCompare.start.body` | Tick two to four listings on the search page, then press Compare. | حدّد من إعلانين إلى أربعة في صفحة البحث، ثم اضغط «مقارنة». | |
| `listingCompare.gone.title` | These listings can't be compared any more | لم تعد مقارنة هذه الإعلانات ممكنة | |
| `listingCompare.gone.body` | Fewer than two of them are still available. | لم يعد متاحًا منها إعلانان على الأقل. | |
| `listingCompare.bar.label` | Listings to compare | إعلانات للمقارنة | |
| `listingCompare.bar.oneMore` | 1 chosen. Choose at least one more to compare. | تم اختيار إعلان واحد. اختر إعلانًا آخر على الأقل للمقارنة. | |
| `listingCompare.bar.count` | {count} of {max} chosen | تم اختيار {count} من {max} | |
| `listingCompare.bar.clear` | Clear | مسح | |
| `listingCompare.bar.compare` | Compare | مقارنة | |
| `listingCompare.ai.chip` | AI | AI | |
| `listingCompare.ai.title` | Written comparison | مقارنة مكتوبة | |
| `listingCompare.ai.intro` | A few neutral sentences about the differences, written only from the table below. | بضع جمل محايدة عن الفروق، مكتوبة من الجدول أدناه فقط. | |
| `listingCompare.ai.check` | Written from the table below. Check the details with the listers. | مكتوبة من الجدول أدناه. تحقّق من التفاصيل مع المعلنين. | |
| `listingCompare.ai.checkEnglish` | Written from the table below, in English. Check the details with the listers. | مكتوبة بالإنجليزية من الجدول أدناه. تحقّق من التفاصيل مع المعلنين. | |
| `listingCompare.ai.write` | Write a comparison | اكتب مقارنة | |
| `listingCompare.ai.again` | Write again | اكتب مجددًا | |
| `listingCompare.ai.working` | Writing… | جارٍ الكتابة… | |
| `listingCompare.ai.done` | The comparison is written. | كُتبت المقارنة. | |
| `listingCompare.ai.sources` | Where this comes from | مصدر هذه المعلومة | |
| `listingCompare.ai.cell` | {letter} · {row} | {letter} · {row} | |
| `listingCompare.ai.nothing` | The AI wrote nothing that the table supports. You can try again. | لم يكتب الذكاء الاصطناعي ما يؤيده الجدول. يمكنك المحاولة مجددًا. | |
| `listingCompare.ai.unknowns` | Not stated by every lister | ما لم يذكره كل المعلنين | |
| `listingCompare.ai.unknown` | {row}: not stated for {listings} | {row}: غير مذكور في {listings} | |
| `listingCompare.ai.leftOut` | {count, plural, one {# sentence was left out because the table doesn't support it.} other {# sentences were left out because the table doesn't support them.}} | {count, plural, zero {لم تُحذف أي جملة.} one {حُذفت جملة واحدة لأن الجدول لا يؤيدها.} two {حُذفت جملتان لأن الجدول لا يؤيدهما.} few {حُذفت # جمل لأن الجدول لا يؤيدها.} many {حُذفت # جملة لأن الجدول لا يؤيدها.} other {حُذفت # جملة لأن الجدول لا يؤيدها.}} | |
| `listingCompare.ai.stale` | The listings changed since this page opened. | تغيّرت الإعلانات منذ فتح هذه الصفحة. | |
| `listingCompare.ai.reload` | Reload | إعادة التحميل | |
| `listingCompare.ai.off` | Written comparisons are turned off on the platform. | المقارنات المكتوبة متوقفة على المنصة. | |
| `listingCompare.ai.throttled` | You've asked for many comparisons in the last hour. | طلبت مقارنات كثيرة خلال الساعة الماضية. | |
| `listingCompare.ai.retryIn` | Try again in {minutes, plural, one {# minute} other {# minutes}}. | أعد المحاولة بعد {minutes, plural, zero {لحظات} one {دقيقة واحدة} two {دقيقتين} few {# دقائق} many {# دقيقة} other {# دقيقة}}. | |
| `listingCompare.ai.paused` | The AI is paused right now. Try again later. | الذكاء الاصطناعي متوقف مؤقتًا الآن. حاول لاحقًا. | |
| `listingCompare.ai.unavailable` | The AI isn't available right now. Try again later. | الذكاء الاصطناعي غير متاح الآن. حاول لاحقًا. | |

## Investment tab of a listing (69)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `listings.investment.assumptions` | Assumptions | الافتراضات | |
| `listings.investment.assumptionsHelp` | Leave a field empty to use the value shown under it. Nothing here is saved. | اترك الحقل فارغًا لاستخدام القيمة المكتوبة تحته. لا يُحفظ شيء هنا. | |
| `listings.investment.results` | If bought to let | عند الشراء بغرض التأجير | |
| `listings.investment.field.price` | Purchase price | سعر الشراء | |
| `listings.investment.field.rent` | Monthly rent | الإيجار الشهري | |
| `listings.investment.field.vacancy` | Time empty (% of the year) | مدة الشغور (% من السنة) | |
| `listings.investment.field.maintenance` | Maintenance (% of rent) | الصيانة (% من الإيجار) | |
| `listings.investment.field.management` | Management (% of rent) | الإدارة (% من الإيجار) | |
| `listings.investment.field.other` | Other yearly costs | تكاليف سنوية أخرى | |
| `listings.investment.field.tax` | Property tax a year | ضريبة العقار السنوية | |
| `listings.investment.field.purchase` | Buying costs (once) | تكاليف الشراء (مرة واحدة) | |
| `listings.investment.field.loan` | Buying with a loan | الشراء بقرض | |
| `listings.investment.field.down` | Down payment (% of price) | الدفعة الأولى (% من السعر) | |
| `listings.investment.field.rate` | Interest rate (% a year) | سعر الفائدة (% سنويًا) | |
| `listings.investment.field.years` | Loan length (years) | مدة القرض (بالسنوات) | |
| `listings.investment.field.growth` | Your price growth scenarios (% a year) | توقعاتك لنمو السعر (% سنويًا) | |
| `listings.investment.field.growthN` | Price growth, scenario {n} | نمو السعر، التوقع {n} | |
| `listings.investment.field.holding` | Years before selling | السنوات قبل البيع | |
| `listings.investment.growthHelp` | Up to three rates of your own, from −50 to 50; a negative rate is a fall in price. We don't forecast prices. | حتى ثلاثة معدلات من اختيارك، من −50 إلى 50؛ المعدل السالب يعني انخفاض السعر. نحن لا نتوقع الأسعار. | |
| `listings.investment.reset` | Clear all | مسح الكل | |
| `listings.investment.needed` | Needed for a loan. | مطلوب لحساب القرض. | |
| `listings.investment.range` | Enter a number from {min} to {max}. | أدخل رقمًا من {min} إلى {max}. | |
| `listings.investment.source.listing` | {value}: the asking price | {value}: السعر المطلوب | |
| `listings.investment.source.median` | {value}: the middle asking rent of {n} similar listings ({from} to {to}) | {value}: وسيط الإيجار المطلوب في {n} من الإعلانات المشابهة (من {from} إلى {to}) | |
| `listings.investment.source.market_calculator` | {value}: estimated from the market's published rates | {value}: تقدير من النسب المعلنة في السوق | |
| `listings.investment.source.platform_default` | {value}: our assumption | {value}: افتراض من عندنا | |
| `listings.investment.source.none` | {value}: not estimated for this market. Add your own. | {value}: لا تقدير لهذا السوق. أدخل قيمتك. | |
| `listings.investment.fix` | Correct the marked fields to see the figures. | صحّح الحقول المحددة لعرض الأرقام. | |
| `listings.investment.needRent.title` | Enter a monthly rent to see the figures | أدخل الإيجار الشهري لعرض الأرقام | |
| `listings.investment.needRent.body` | There aren't enough similar rent listings to suggest one. | لا توجد إعلانات إيجار مشابهة كافية لاقتراح قيمة. | |
| `listings.investment.busy` | Too many calculations in a short time. | حسابات كثيرة في وقت قصير. | |
| `listings.investment.again` | Try again | حاول مجددًا | |
| `listings.investment.updating` | Working out… | جارٍ الحساب… | |
| `listings.investment.summary` | Net yield {net}, gross yield {gross}, yearly cash flow {cash} | صافي العائد {net}، إجمالي العائد {gross}، التدفق النقدي السنوي {cash} | |
| `listings.investment.notAdvice` | General information, not financial advice | معلومات عامة وليست نصيحة مالية | |
| `listings.investment.how` | How it's worked out | كيف حُسبت الأرقام | |
| `listings.investment.figure.gross_annual_rent` | Rent in a full year | إيجار سنة كاملة | |
| `listings.investment.figure.collected_rent` | Rent collected | الإيجار المحصَّل | |
| `listings.investment.figure.operating_costs` | Running costs | التكاليف الجارية | |
| `listings.investment.figure.net_operating_income` | Income after running costs | الدخل بعد التكاليف | |
| `listings.investment.figure.gross_yield_pct` | Gross yield | إجمالي العائد | |
| `listings.investment.figure.net_yield_pct` | Net yield | صافي العائد | |
| `listings.investment.figure.cash_invested` | Cash needed to buy | النقد المطلوب للشراء | |
| `listings.investment.figure.loan_amount` | Loan | القرض | |
| `listings.investment.figure.monthly_loan_payment` | Monthly loan payment | القسط الشهري | |
| `listings.investment.figure.annual_cash_flow` | Yearly cash flow | التدفق النقدي السنوي | |
| `listings.investment.figure.cash_on_cash_pct` | Return on cash | العائد على النقد | |
| `listings.investment.formula.gross_annual_rent` | Monthly rent × 12 | الإيجار الشهري × 12 | |
| `listings.investment.formula.collected_rent` | Full year's rent, less the time empty | إيجار سنة كاملة ناقص مدة الشغور | |
| `listings.investment.formula.operating_costs` | Maintenance and management + property tax + other yearly costs | الصيانة والإدارة + ضريبة العقار + التكاليف السنوية الأخرى | |
| `listings.investment.formula.net_operating_income` | Rent collected − running costs | الإيجار المحصَّل − التكاليف الجارية | |
| `listings.investment.formula.gross_yield_pct` | Full year's rent ÷ price | إيجار سنة كاملة ÷ السعر | |
| `listings.investment.formula.net_yield_pct` | Income after running costs ÷ price | الدخل بعد التكاليف ÷ السعر | |
| `listings.investment.formula.cash_invested` | Down payment (or the full price) + buying costs | الدفعة الأولى (أو السعر كاملًا) + تكاليف الشراء | |
| `listings.investment.formula.loan_amount` | Price − down payment | السعر − الدفعة الأولى | |
| `listings.investment.formula.monthly_loan_payment` | The same payment every month until the loan is repaid | قسط ثابت كل شهر حتى سداد القرض | |
| `listings.investment.formula.annual_cash_flow` | Income after running costs − a year of loan payments | الدخل بعد التكاليف − أقساط سنة | |
| `listings.investment.formula.cash_on_cash_pct` | Yearly cash flow ÷ cash needed to buy | التدفق النقدي السنوي ÷ النقد المطلوب للشراء | |
| `listings.investment.scenario.title` | {years, plural, one {After # year} other {After # years}} | {years, plural, zero {الآن} one {بعد سنة} two {بعد سنتين} few {بعد # سنوات} many {بعد # سنة} other {بعد # سنة}} | |
| `listings.investment.scenario.help` | With your own growth rates; not a forecast. Total return is the yearly cash flow plus the change in price. Selling costs and the part of the loan you pay off aren't counted. | بحسب نسبك أنت، وليست توقعًا. العائد الكلي هو التدفق النقدي السنوي مع تغيّر السعر، ولا يشمل تكاليف البيع ولا ما سُدِّد من القرض. | |
| `listings.investment.scenario.growth` | Growth a year | النمو سنويًا | |
| `listings.investment.scenario.value` | Value | القيمة | |
| `listings.investment.scenario.loan` | Loan left | المتبقي من القرض | |
| `listings.investment.scenario.total` | Total return | العائد الكلي | |
| `listings.investment.scenario.roi` | Return on cash | العائد على النقد | |
| `listings.investment.scenario.helpFull` | With your own growth rates; not a forecast. Total return is the cash flow over the years, plus the change in price, plus the part of the loan paid off, less the buying costs. Selling costs aren't counted. | بمعدلات النمو التي تختارها؛ ليست توقعًا. العائد الإجمالي هو التدفق النقدي على مدى السنوات، مضافًا إليه تغيّر السعر والجزء المسدَّد من القرض، مطروحًا منه تكاليف الشراء. لا تُحتسب تكاليف البيع. | |
| `listings.investment.disclaimer` | General information, not financial advice. Rents are asking prices of listings on this platform, not achieved rents; taxes and fees are estimates. Check figures with a licensed adviser. | معلومات عامة وليست نصيحة مالية. الإيجارات هي الأسعار المطلوبة في إعلانات هذه المنصة، لا الإيجارات المحققة؛ والضرائب والرسوم تقديرية. راجِع الأرقام مع مستشار مرخّص. | |
| `listings.investment.note.pk_236k_not_included` | Advance tax on purchase (section 236K) is not included; it depends on filer status. | لا تشمل الأرقام ضريبة الشراء المسبقة (المادة 236K)؛ فهي تعتمد على وضعك الضريبي. | |
| `listings.investment.note.loan_paid_off` | {years, plural, one {The loan is paid off after # year;} other {The loan is paid off after # years;}} no loan payments are counted after that. | {years, plural, one {يُسدَّد القرض بعد سنة واحدة؛} two {يُسدَّد القرض بعد سنتين؛} few {يُسدَّد القرض بعد # سنوات؛} other {يُسدَّد القرض بعد # سنة؛}} ولا تُحتسب أقساط بعد ذلك. | |

## Pending AI actions (32)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `pendingActions.title` | Waiting for your answer | في انتظار ردّك | |
| `pendingActions.help` | The AI assistant prepared this in your chat with it. Nothing happens until you confirm. | أعدّ المساعد الذكي هذا في محادثتك معه. لن يحدث شيء حتى تؤكّد. | |
| `pendingActions.expires` | Expires {when} | تنتهي الصلاحية {when} | |
| `pendingActions.expiring` | About to expire | على وشك الانتهاء | |
| `pendingActions.confirm` | Confirm | تأكيد | |
| `pendingActions.decline` | Decline | رفض | |
| `pendingActions.paused` | The assistant is paused right now. Try again later. | المساعد متوقف مؤقتًا. حاول مرة أخرى لاحقًا. | |
| `pendingActions.error` | That didn't work. Try again. | لم ينجح ذلك. حاول مرة أخرى. | |
| `pendingActions.tool.list_property` | Save a draft listing | حفظ مسودة عقار | |
| `pendingActions.tool.submit_listing` | Send a listing for review | إرسال عقار للمراجعة | |
| `pendingActions.tool.connect_to_agent` | Connect with an agent | التواصل مع وسيط | |
| `pendingActions.tool.create_enquiry` | Send an enquiry | إرسال استفسار | |
| `pendingActions.tool.book_viewing` | Book a viewing | حجز معاينة | |
| `pendingActions.tool.cancel_viewing` | Cancel a viewing | إلغاء معاينة | |
| `pendingActions.tool.reschedule_viewing` | Move a viewing | تغيير موعد معاينة | |
| `pendingActions.tool.create_saved_search` | Get alerts about new listings | تلقّي تنبيهات بالعقارات الجديدة | |
| `pendingActions.tool.remember_preferences` | Remember your preferences | تذكّر تفضيلاتك | |
| `pendingActions.tool.initiate_deal_lock` | Reserve a property | حجز عقار | |
| `pendingActions.tool.generate_property_audit` | Make a property audit report | إعداد تقرير تدقيق عقاري | |
| `pendingActions.tool.other` | Assistant action | إجراء من المساعد | |
| `pendingActions.outcome.title` | {action}: {outcome} | {action}: {outcome} | |
| `pendingActions.outcome.done` | done | تم | |
| `pendingActions.outcome.failed` | not done | لم يتم | |
| `pendingActions.outcome.declined` | declined, nothing was done | رُفض، ولم يحدث شيء | |
| `pendingActions.outcome.gone` | no longer waiting for an answer (it expired, was answered or was replaced) | لم يعد في انتظار ردّ (انتهت صلاحيته أو أُجيب عنه أو استُبدل) | |
| `pendingActions.outcome.unknown` | we couldn't see how it ended | تعذّرت معرفة النتيجة | |
| `pendingActions.outcome.unknownHelp` | The connection broke. Check your chat with the assistant before asking for it again. | انقطع الاتصال. راجع محادثتك مع المساعد قبل أن تطلب ذلك مرة أخرى. | |
| `pendingActions.banner.label` | AI assistant | المساعد الذكي | |
| `pendingActions.banner.text` | The AI assistant is waiting for your answer on {count, plural, one {# action} other {# actions}}. | ينتظر المساعد الذكي ردّك على {count, plural, one {إجراء واحد} two {إجراءين} few {# إجراءات} many {# إجراءً} other {# إجراء}}. | |
| `pendingActions.banner.review` | Review | مراجعة | |
| `pendingActions.banner.later` | Hide for now | إخفاء الآن | |
| `pendingActions.forOrg` | For {org} | لصالح {org} | |

## Live suggestions in a chat (16)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `inbox.copilot.title` | Live suggestions | اقتراحات مباشرة | |
| `inbox.copilot.status.connecting` | Connecting to the assistant… | جارٍ الاتصال بالمساعد… | |
| `inbox.copilot.status.reconnecting` | Connection lost. Reconnecting… | انقطع الاتصال. جارٍ إعادة الاتصال… | |
| `inbox.copilot.status.unavailable` | Live suggestions aren't available right now. | الاقتراحات المباشرة غير متاحة الآن. | |
| `inbox.copilot.status.listening` | Listening. Suggestions appear after their next message. | في وضع الاستماع. تظهر الاقتراحات بعد رسالتهم التالية. | |
| `inbox.copilot.status.preparing` | They wrote. Preparing suggestions… | وصلت رسالة. جارٍ إعداد الاقتراحات… | |
| `inbox.copilot.status.nothing` | Nothing to suggest for their last message. | لا اقتراحات لرسالتهم الأخيرة. | |
| `inbox.copilot.status.ready` | Suggestions for their last message | اقتراحات لرسالتهم الأخيرة | |
| `inbox.copilot.retry` | Try again | حاول مرة أخرى | |
| `inbox.copilot.use` | Put in the reply | ضعه في الرد | |
| `inbox.copilot.check` | Written by AI. Check it and change it before you send. | كتبه الذكاء الاصطناعي. راجعه وعدّله قبل الإرسال. | |
| `inbox.copilot.listings` | Your highest-rated listings | عقاراتك الأعلى تقييمًا | |
| `inbox.copilot.listingsHelp` | Not chosen for this client. | لم تُختر لهذا العميل. | |
| `inbox.copilot.newTab` | (opens in a new tab) | (يفتح في تبويب جديد) | |
| `inbox.copilot.listingsMatched` | Listings for their search | عقارات تطابق بحثه | |
| `inbox.copilot.listingsMatchedHelp` | Your listings that match what the client last searched for in this chat. | عقاراتك التي تطابق آخر بحث أجراه العميل في هذه المحادثة. | |

## Sending a listing on WhatsApp (20)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `inbox.sendListing.open` | Send a listing | إرسال عقار | |
| `inbox.sendListing.title` | Send a listing on WhatsApp | إرسال عقار عبر واتساب | |
| `inbox.sendListing.body` | They get its photo, title, price, place and a link to its page. | تصلهم الصورة والعنوان والسعر والموقع ورابط الصفحة. | |
| `inbox.sendListing.listing` | Listing | العقار | |
| `inbox.sendListing.choose` | Choose a listing | اختر عقارًا | |
| `inbox.sendListing.search` | Search by title or reference | ابحث بالعنوان أو الرقم المرجعي | |
| `inbox.sendListing.noMatch` | No live listing matches. | لا يوجد عقار منشور مطابق. | |
| `inbox.sendListing.empty` | No live listings yet. Publish one first. | لا توجد عقارات منشورة بعد. انشر عقارًا أولًا. | |
| `inbox.sendListing.kept` | Kept for this lead | محفوظ لهذا العميل | |
| `inbox.sendListing.note` | Note (optional) | ملاحظة (اختياري) | |
| `inbox.sendListing.noteHelp` | Goes above the listing in the same message. | تظهر فوق العقار في الرسالة نفسها. | |
| `inbox.sendListing.send` | Send listing | إرسال العقار | |
| `inbox.sendListing.queued` | Listing waiting to send | العقار بانتظار الإرسال | |
| `inbox.sendListing.queuedBody` | The mark in the chat shows if it arrives. | تُظهر العلامة في المحادثة ما إذا وصل. | |
| `inbox.sendListing.failed` | Listing not sent | لم يُرسل العقار | |
| `inbox.sendListing.problems.windowClosed` | The 24-hour WhatsApp window is closed. Send an approved template instead. | انتهت نافذة واتساب البالغة 24 ساعة. أرسل قالبًا معتمدًا بدلًا من ذلك. | |
| `inbox.sendListing.problems.noPhone` | This person has no WhatsApp number. | ليس لدى هذا الشخص رقم واتساب. | |
| `inbox.sendListing.problems.withheld` | This person stopped sharing contact details. | توقف هذا الشخص عن مشاركة بيانات الاتصال. | |
| `inbox.sendListing.problems.notConnected` | Your organization's WhatsApp number isn't connected. | رقم واتساب الخاص بمؤسستك غير متصل. | |
| `inbox.sendListing.problems.notLive` | This listing isn't live any more. Choose another. | لم يعد هذا العقار منشورًا. اختر غيره. | |

## Contacts (56)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `contacts.title` | Contacts | جهات الاتصال | |
| `contacts.subtitleOrg` | Everyone your organization has a lead from, once each. | كل شخص لدى مؤسستك عميل محتمل منه، مرة واحدة لكل شخص. | |
| `contacts.subtitleOwn` | Everyone among your leads, once each. | كل الأشخاص ضمن عملائك المحتملين، مرة واحدة لكل شخص. | |
| `contacts.tableCaption` | Contacts, newest lead first | جهات الاتصال، الأحدث أولاً | |
| `contacts.search` | Search contacts | البحث في جهات الاتصال | |
| `contacts.searchPlaceholder` | Name or phone number | الاسم أو رقم الهاتف | |
| `contacts.clearTag` | Stop showing only “{tag}” | إلغاء الاقتصار على «{tag}» | |
| `contacts.showTag` | Show everyone tagged “{tag}” | عرض كل من لديه الوسم «{tag}» | |
| `contacts.tagsOf` | Tags of {name} | وسوم {name} | |
| `contacts.moreTags` | +{count} | +{count} | |
| `contacts.col.person` | Person | الشخص | |
| `contacts.col.leads` | Leads | الطلبات | |
| `contacts.col.tags` | Tags | الوسوم | |
| `contacts.col.lastLead` | Newest lead | أحدث طلب | |
| `contacts.col.lastContact` | Last contacted | آخر تواصل معه | |
| `contacts.col.lastMessage` | Last message | آخر رسالة | |
| `contacts.leads` | {count, plural, one {# lead} other {# leads}}, {open} open | {count, plural, one {طلب واحد} two {طلبان} few {# طلبات} many {# طلبًا} other {# طلب}}، المفتوح منها {open} | |
| `contacts.lastLead` | newest lead {when} | أحدث طلب {when} | |
| `contacts.never` | Never | أبدًا | |
| `contacts.unnamed` | Unnamed contact | جهة اتصال بلا اسم | |
| `contacts.phoneWithheld` | Phone not shared | الهاتف غير مُشارك | |
| `contacts.noPhone` | No phone | لا يوجد هاتف | |
| `contacts.noAccess.title` | You can't see contacts | لا يمكنك عرض جهات الاتصال | |
| `contacts.noAccess.body` | Ask an owner or admin of this organization for access. | اطلب الوصول من مالك هذه المؤسسة أو مديرها. | |
| `contacts.notFound.title` | Contact not found | جهة الاتصال غير موجودة | |
| `contacts.notFound.body` | They may have been removed, or none of their leads is yours. | ربما أُزيلت، أو ليس أي من طلباتها مُسندًا إليك. | |
| `contacts.empty.title` | No contacts yet | لا توجد جهات اتصال بعد | |
| `contacts.empty.body` | People appear here when they become a lead. | يظهر الأشخاص هنا عندما يصبحون عملاء محتملين. | |
| `contacts.empty.bodyOwn` | People appear here when one of their leads is assigned to you. | يظهر الأشخاص هنا عندما يُسند إليك أحد طلباتهم. | |
| `contacts.empty.filteredTitle` | Nobody matches | لا أحد يطابق البحث | |
| `contacts.empty.filteredBody` | Try another name, or at least 4 digits of the phone number. | جرّب اسمًا آخر، أو 4 أرقام على الأقل من رقم الهاتف. | |
| `contacts.empty.clear` | Show everyone | عرض الجميع | |
| `contacts.back` | All contacts | كل جهات الاتصال | |
| `contacts.ownName` | Calls themselves <b>{name}</b> | الاسم الذي يستخدمه الشخص: <b>{name}</b> | |
| `contacts.tabsLabel` | Contact sections | أقسام جهة الاتصال | |
| `contacts.tabs.leads` | Leads | الطلبات | |
| `contacts.tabs.messages` | Messages | الرسائل | |
| `contacts.messagesHint` | Everything said with this person. To reply, open one of their leads. | كل ما دار مع هذا الشخص. للرد، افتح أحد طلباته. | |
| `contacts.lead.noIntent` | Lead | طلب | |
| `contacts.lead.added` | Added {date} | أُضيف في {date} | |
| `contacts.lead.contacted` | contacted {when} | آخر تواصل {when} | |
| `contacts.edit.open` | Edit name and tags | تعديل الاسم والوسوم | |
| `contacts.edit.title` | Edit contact | تعديل جهة الاتصال | |
| `contacts.edit.body` | Only your organization sees this name and these tags. | هذا الاسم وهذه الوسوم تظهر لمؤسستك فقط. | |
| `contacts.edit.name` | Name in your organization | الاسم في مؤسستك | |
| `contacts.edit.nameHelp` | Leave empty to use their own name: <b>{name}</b> | اتركه فارغًا لاستخدام اسم الشخص نفسه: <b>{name}</b> | |
| `contacts.edit.tag` | New tag | وسم جديد | |
| `contacts.edit.tags` | Tags | الوسوم | |
| `contacts.edit.add` | Add | إضافة | |
| `contacts.edit.remove` | Remove tag “{tag}” | إزالة الوسم «{tag}» | |
| `contacts.edit.tooMany` | A contact can have {max} tags at most. Remove one first. | الحد الأقصى {max} وسمًا لكل جهة اتصال. أزل وسمًا أولاً. | |
| `contacts.edit.cancel` | Cancel | إلغاء | |
| `contacts.edit.save` | Save | حفظ | |
| `contacts.edit.saved` | Contact saved | تم حفظ جهة الاتصال | |
| `contacts.tagFilter` | Show a tag | عرض وسم | |
| `contacts.tagOption` | {tag} ({count, number}) | {tag} ({count, number}) | |

## Offers (107)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `offers.title` | Offers | العروض | |
| `offers.subtitleOrg` | Every offer and counter-offer on your organization's leads. | كل عرض وعرض مقابل على عملاء مؤسستك المحتملين. | |
| `offers.subtitleOwn` | Offers on the leads assigned to you. | العروض على العملاء المحتملين المسندين إليك. | |
| `offers.new` | Record offer | تسجيل عرض | |
| `offers.tableCaption` | Offers, newest first | العروض، الأحدث أولاً | |
| `offers.tabsLabel` | Offer status | حالة العرض | |
| `offers.tabs.all` | All | الكل | |
| `offers.status.open` | Open | مفتوح | |
| `offers.status.countered` | Countered | قوبل بعرض | |
| `offers.status.accepted` | Accepted | مقبول | |
| `offers.status.rejected` | Rejected | مرفوض | |
| `offers.status.withdrawn` | Withdrawn | مسحوب | |
| `offers.status.expired` | Expired | منتهي | |
| `offers.party.client` | Client | العميل | |
| `offers.party.counterparty` | Owner / landlord side | جهة المالك / المؤجر | |
| `offers.basis.total` | Total | إجمالي | |
| `offers.basis.per_month` | Per month | شهرياً | |
| `offers.basis.per_year` | Per year | سنوياً | |
| `offers.col.amount` | Amount | المبلغ | |
| `offers.col.lead` | Lead | العميل المحتمل | |
| `offers.col.listing` | Listing | الإعلان | |
| `offers.col.party` | From | من | |
| `offers.col.status` | Status | الحالة | |
| `offers.col.expires` | Expires | ينتهي | |
| `offers.col.recorded` | Recorded | سُجّل | |
| `offers.openNamed` | Open the offer of {amount} | فتح العرض بقيمة {amount} | |
| `offers.aLead` | A lead | عميل محتمل | |
| `offers.aListing` | A listing | إعلان | |
| `offers.noListing` | No listing | بلا إعلان | |
| `offers.forLead` | Lead: {name} | العميل المحتمل: {name} | |
| `offers.clearLead` | Show offers on every lead | عرض العروض على كل العملاء المحتملين | |
| `offers.summary.label` | Offers by status | العروض حسب الحالة | |
| `offers.summary.open` | Open | مفتوحة | |
| `offers.summary.countered` | Countered | قوبلت بعرض | |
| `offers.summary.accepted` | Accepted | مقبولة | |
| `offers.summary.closed` | Closed without a deal | أُغلقت دون صفقة | |
| `offers.summary.closedHint` | Rejected, withdrawn or expired | مرفوضة أو مسحوبة أو منتهية | |
| `offers.empty.title` | No offers yet | لا عروض بعد | |
| `offers.empty.body` | Record an offer when a client or an owner names a price. | سجّل عرضاً عندما يحدد العميل أو المالك سعراً. | |
| `offers.empty.filteredTitle` | No offers here | لا عروض هنا | |
| `offers.empty.filteredBody` | Try another status, or show every lead. | جرّب حالة أخرى، أو اعرض كل العملاء المحتملين. | |
| `offers.noAccess.title` | You can't see offers | لا يمكنك رؤية العروض | |
| `offers.noAccess.body` | Ask an owner or admin of this organization for access. | اطلب الوصول من مالك هذه المؤسسة أو مسؤولها. | |
| `offers.sheet.title` | Offer negotiation | التفاوض على العرض | |
| `offers.sheet.notFound.title` | Offer not found | العرض غير موجود | |
| `offers.sheet.notFound.body` | It may be on a lead that isn't yours. | قد يكون على عميل محتمل ليس لك. | |
| `offers.sheet.closed` | This negotiation is closed. Record a new offer to start again. | هذا التفاوض مغلق. سجّل عرضاً جديداً للبدء من جديد. | |
| `offers.sheet.chain` | {count, plural, one {# offer} other {# offers}} in this negotiation | {count, plural, zero {لا عروض} one {عرض واحد} two {عرضان} few {# عروض} many {# عرضاً} other {# عرض}} في هذا التفاوض | |
| `offers.sheet.first` | First offer | العرض الأول | |
| `offers.sheet.counter` | Counter-offer | عرض مقابل | |
| `offers.recordedBy` | {when} by <b>{name}</b> | {when} بواسطة <b>{name}</b> | |
| `offers.recordedAt` | {when} | {when} | |
| `offers.expiresAt` | expires {when} | ينتهي {when} | |
| `offers.decidedAt` | {status} {when} | {status} {when} | |
| `offers.counter` | Counter | عرض مقابل | |
| `offers.decide.accepted.action` | Accept | قبول | |
| `offers.decide.accepted.title` | Accept this offer? | قبول هذا العرض؟ | |
| `offers.decide.accepted.body` | {amount} is recorded as accepted. Nothing is paid and the listing doesn't change; move the lead on when the deal closes. | يُسجَّل {amount} كمقبول. لا يُدفع شيء ولا يتغير الإعلان؛ انقل العميل المحتمل عند إتمام الصفقة. | |
| `offers.decide.accepted.done` | Offer accepted | قُبل العرض | |
| `offers.decide.rejected.action` | Reject | رفض | |
| `offers.decide.rejected.title` | Reject this offer? | رفض هذا العرض؟ | |
| `offers.decide.rejected.body` | {amount} is recorded as rejected. The negotiation ends. | يُسجَّل {amount} كمرفوض. ينتهي التفاوض. | |
| `offers.decide.rejected.done` | Offer rejected | رُفض العرض | |
| `offers.decide.withdrawn.action` | Mark withdrawn | تعليم كمسحوب | |
| `offers.decide.withdrawn.title` | Mark this offer withdrawn? | تعليم هذا العرض كمسحوب؟ | |
| `offers.decide.withdrawn.body` | Whoever made the offer of {amount} took it back. The negotiation ends. | من قدّم العرض بقيمة {amount} سحبه. ينتهي التفاوض. | |
| `offers.decide.withdrawn.done` | Offer marked withdrawn | عُلّم العرض كمسحوب | |
| `offers.decide.cancel` | Keep it open | إبقاؤه مفتوحاً | |
| `offers.decide.note` | Note (optional) | ملاحظة (اختيارية) | |
| `offers.decide.noteHelper` | Why — the team sees this with the offer. | السبب — يراه الفريق مع العرض. | |
| `offers.errors.alreadyAccepted` | Another offer for this listing is already accepted on this lead. | يوجد عرض مقبول آخر لهذا الإعلان على هذا العميل المحتمل. | |
| `offers.errors.notOpen` | This offer was decided or expired meanwhile. The negotiation now shows where it is. | تقرر هذا العرض أو انتهى في الأثناء. يظهر التفاوض الآن حالته الحالية. | |
| `offers.form.newTitle` | Record an offer | تسجيل عرض | |
| `offers.form.counterTitle` | Record a counter-offer | تسجيل عرض مقابل | |
| `offers.form.answering` | Answering | الرد على | |
| `offers.form.lead` | Lead | العميل المحتمل | |
| `offers.form.party` | Offer from | العرض من | |
| `offers.form.partyCounter` | A counter-offer comes from the other side. | العرض المقابل يأتي من الطرف الآخر. | |
| `offers.form.listing` | Listing | الإعلان | |
| `offers.form.listingHelper` | Optional. Your organization's listings. | اختياري. إعلانات مؤسستك. | |
| `offers.form.listingNone` | No listing | بلا إعلان | |
| `offers.form.listingSearch` | Title or reference | العنوان أو الرقم المرجعي | |
| `offers.form.listingNoMatch` | No listing matches. | لا يوجد إعلان مطابق. | |
| `offers.form.listingEmpty` | No listings yet. | لا إعلانات بعد. | |
| `offers.form.listingClear` | No listing | بلا إعلان | |
| `offers.form.amount` | Amount | المبلغ | |
| `offers.form.currency` | Currency | العملة | |
| `offers.form.basis` | Basis | الأساس | |
| `offers.form.expires` | Expires (optional) | ينتهي (اختياري) | |
| `offers.form.expiresHelper` | Within a year. | خلال سنة. | |
| `offers.form.expiresHelperZone` | Within a year; time in {zone}. | خلال سنة؛ الوقت بتوقيت {zone}. | |
| `offers.form.conditions` | Conditions | الشروط | |
| `offers.form.conditionsHelper` | Optional, up to 1,000 characters. | اختياري، حتى 1000 حرف. | |
| `offers.form.conditionsPlaceholder` | e.g. 30% now, the rest on transfer | مثلاً 30٪ الآن والباقي عند نقل الملكية | |
| `offers.form.note` | Recording an offer moves the lead to the Offer stage if it's earlier. No money moves. | تسجيل العرض ينقل العميل المحتمل إلى مرحلة العرض إن كان قبلها. لا تُنقل أي أموال. | |
| `offers.form.close` | Cancel | إلغاء | |
| `offers.form.submit` | Record offer | تسجيل العرض | |
| `offers.form.submitCounter` | Record counter-offer | تسجيل العرض المقابل | |
| `offers.form.recorded` | Offer recorded | سُجّل العرض | |
| `offers.form.countered` | Counter-offer recorded | سُجّل العرض المقابل | |
| `offers.form.errors.leadNeeded` | Choose the lead. | اختر العميل المحتمل. | |
| `offers.form.errors.amountNeeded` | Enter a whole amount above zero. | أدخل مبلغاً صحيحاً أكبر من صفر. | |
| `offers.form.errors.amountTooBig` | That amount is too large. | هذا المبلغ كبير جداً. | |
| `offers.form.errors.timeNeeded` | Enter a date and time. | أدخل التاريخ والوقت. | |
| `offers.form.errors.expiryRange` | Choose a time between now and a year ahead. | اختر وقتاً بين الآن وسنة من الآن. | |
| `offers.form.errors.leadUnavailable` | This lead isn't available to you. | هذا العميل المحتمل غير متاح لك. | |
| `offers.form.errors.answered` | That offer was decided meanwhile; it can't be countered now. | تقرر هذا العرض في الأثناء؛ لا يمكن الرد عليه الآن. | |

## My agent profile (105)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `agentProfile.title` | My agent profile | ملفي كوسيط | |
| `agentProfile.subtitle` | What clients and lead routing see about you. It is the same in every organization you work in. | ما يراه العملاء وتوزيع العملاء المحتملين عنك. وهو نفسه في كل مؤسسة تعمل فيها. | |
| `agentProfile.none.title` | No agent profile | لا يوجد ملف وسيط | |
| `agentProfile.none.body` | This account has no agent profile, so there is nothing to show here. Your name, password and notifications are in account settings. | ليس لهذا الحساب ملف وسيط، فلا يوجد ما يُعرض هنا. اسمك وكلمة المرور والإشعارات في إعدادات الحساب. | |
| `agentProfile.summary.verified` | Verified | موثّق | |
| `agentProfile.summary.notVerified` | Not verified | غير موثّق | |
| `agentProfile.summary.featured` | Featured | مميّز | |
| `agentProfile.summary.paused` | Not receiving leads | لا يستقبل عملاء جدد | |
| `agentProfile.summary.pending` | Waiting for approval | بانتظار الموافقة | |
| `agentProfile.summary.rejected` | Application declined | رُفض الطلب | |
| `agentProfile.summary.organization` | Organization | المؤسسة | |
| `agentProfile.summary.independent` | Independent | مستقل | |
| `agentProfile.summary.employment` | Works as | طبيعة العمل | |
| `agentProfile.summary.since` | Agent since | وسيط منذ | |
| `agentProfile.summary.employmentType.internal` | Employee | موظف | |
| `agentProfile.summary.employmentType.freelance` | Freelance | مستقل | |
| `agentProfile.summary.pausedBody` | Your organization has paused you: new leads aren't sent to you until it turns you back on. | أوقفتك مؤسستك مؤقتًا: لن تُرسل إليك عملاء محتملون جدد حتى تعيد تفعيلك. | |
| `agentProfile.summary.rejectedTitle` | Reason given | السبب المذكور | |
| `agentProfile.summary.setByOrg` | Your organization or the platform sets these; you can't change them here. | تحدد مؤسستك أو المنصة هذه البيانات؛ لا يمكنك تغييرها هنا. | |
| `agentProfile.summary.hours` | Viewing hours | مواعيد المعاينات | |
| `agentProfile.summary.account` | Password and notifications | كلمة المرور والإشعارات | |
| `agentProfile.status.title` | Status for new leads | حالتك للعملاء الجدد | |
| `agentProfile.status.body` | Saved at once. Leads are routed to agents who are available. | تُحفظ فورًا. يُوزَّع العملاء المحتملون على الوسطاء المتاحين. | |
| `agentProfile.status.option.available` | Available | متاح | |
| `agentProfile.status.option.availableBody` | Receive new leads | تستقبل عملاء جددًا | |
| `agentProfile.status.option.busy` | Busy | مشغول | |
| `agentProfile.status.option.busyBody` | Others are tried first | يُجرَّب غيرك أولًا | |
| `agentProfile.status.option.offline` | Offline | غير متصل | |
| `agentProfile.status.option.offlineBody` | No new leads | لا عملاء جدد | |
| `agentProfile.status.saved` | Status: {status} | الحالة: {status} | |
| `agentProfile.status.failed` | Couldn't change your status | تعذّر تغيير حالتك | |
| `agentProfile.photo.title` | Photo | الصورة | |
| `agentProfile.photo.body` | Shown to clients next to your name. | تظهر للعملاء بجانب اسمك. | |
| `agentProfile.photo.alt` | Photo of {name} | صورة {name} | |
| `agentProfile.photo.upload` | Upload photo | رفع صورة | |
| `agentProfile.photo.replace` | Replace photo | استبدال الصورة | |
| `agentProfile.photo.remove` | Remove photo | إزالة الصورة | |
| `agentProfile.photo.cancel` | Cancel | إلغاء | |
| `agentProfile.photo.help` | JPEG, PNG or WebP, up to 10 MB. Location data is removed from the file. | JPEG أو PNG أو WebP، حتى 10 ميغابايت. تُحذف بيانات الموقع من الملف. | |
| `agentProfile.photo.uploaded` | Photo saved | حُفظت الصورة | |
| `agentProfile.photo.removed` | Photo removed | أُزيلت الصورة | |
| `agentProfile.photo.failed` | Couldn't save the photo | تعذّر حفظ الصورة | |
| `agentProfile.photo.removeTitle` | Remove your photo? | إزالة صورتك؟ | |
| `agentProfile.photo.removeBody` | Clients will see your initials instead. | سيرى العملاء الأحرف الأولى من اسمك بدلًا منها. | |
| `agentProfile.photo.problem.type` | Choose a JPEG, PNG or WebP image. | اختر صورة JPEG أو PNG أو WebP. | |
| `agentProfile.photo.problem.size` | The image is larger than 10 MB. | حجم الصورة أكبر من 10 ميغابايت. | |
| `agentProfile.details.title` | About you | عنك | |
| `agentProfile.details.body` | Your name, title and how clients reach you. | اسمك ومسماك الوظيفي وكيف يتواصل معك العملاء. | |
| `agentProfile.name.label` | Full name | الاسم الكامل | |
| `agentProfile.designation.label` | Title | المسمى الوظيفي | |
| `agentProfile.designation.help` | For example Senior property consultant. | مثل: مستشار عقاري أول. | |
| `agentProfile.company.label` | Company | الشركة | |
| `agentProfile.company.help` | Leave empty to show your organization. | اتركه فارغًا لعرض اسم مؤسستك. | |
| `agentProfile.phone.label` | Phone | الهاتف | |
| `agentProfile.phone.help` | The number your profile was made with. Your organization can change it. | الرقم الذي أُنشئ به ملفك. يمكن لمؤسستك تغييره. | |
| `agentProfile.whatsapp.label` | WhatsApp number | رقم واتساب | |
| `agentProfile.whatsapp.help` | Only if it differs from your phone. In international format, e.g. <ltr>+971501234567</ltr>. | فقط إن كان مختلفًا عن هاتفك. بالصيغة الدولية، مثل <ltr>+971501234567</ltr>. | |
| `agentProfile.email.label` | Email | البريد الإلكتروني | |
| `agentProfile.bio.label` | Bio | نبذة | |
| `agentProfile.bio.help` | Two to four sentences clients read about you. | من جملتين إلى أربع جمل يقرؤها العملاء عنك. | |
| `agentProfile.coverage.title` | Where you work | أين تعمل | |
| `agentProfile.coverage.body` | Leads are matched to agents by city and area. | يُطابَق العملاء المحتملون مع الوسطاء حسب المدينة والمنطقة. | |
| `agentProfile.primaryCity.label` | Main city | المدينة الرئيسية | |
| `agentProfile.primaryCity.help` | Matched first. | تُطابَق أولًا. | |
| `agentProfile.cities.label` | Cities | المدن | |
| `agentProfile.cities.help` | Every city you cover. | كل مدينة تغطيها. | |
| `agentProfile.areas.label` | Areas and communities | المناطق والمجمعات | |
| `agentProfile.areas.help` | For example Dubai Marina or DHA Phase 5. | مثل دبي مارينا أو DHA المرحلة 5. | |
| `agentProfile.places.add` | Add | إضافة | |
| `agentProfile.places.addTo` | Add to {list} | إضافة إلى {list} | |
| `agentProfile.places.remove` | Remove {name} | إزالة {name} | |
| `agentProfile.places.tooMany` | At most {max}. | {max} على الأكثر. | |
| `agentProfile.specializations.title` | Specializations | التخصصات | |
| `agentProfile.specializations.body` | The kinds of property you handle. | أنواع العقارات التي تتعامل معها. | |
| `agentProfile.specializations.option.residential_buy` | Residential sales | بيع سكني | |
| `agentProfile.specializations.option.residential_rent` | Residential rentals | إيجار سكني | |
| `agentProfile.specializations.option.commercial` | Commercial | تجاري | |
| `agentProfile.specializations.option.plots` | Plots and land | قطع أراضٍ | |
| `agentProfile.specializations.option.new_projects` | New projects and off-plan | مشاريع جديدة وعلى الخارطة | |
| `agentProfile.specializations.option.luxury` | Luxury | فاخر | |
| `agentProfile.specializations.option.industrial` | Industrial and warehouses | صناعي ومستودعات | |
| `agentProfile.licence.title` | Licence | الترخيص | |
| `agentProfile.licence.label` | Licence or registration number | رقم الترخيص أو التسجيل | |
| `agentProfile.licence.body` | Your own licence or registration number, if your market issues one. | رقم ترخيصك أو تسجيلك الشخصي، إن كان سوقك يصدره. | |
| `agentProfile.licence.bodyMarket` | Your {label}. Needed before listings with you as the agent can be published. | {label} الخاص بك. مطلوب قبل نشر الإعلانات التي تكون أنت وسيطها. | |
| `agentProfile.licence.help` | For example {example}. | مثل {example}. | |
| `agentProfile.licence.helpAny` | Checked for format where the market has one. | يُتحقق من صيغته حيث يكون للسوق صيغة. | |
| `agentProfile.licence.required` | Needed to publish | مطلوب للنشر | |
| `agentProfile.problem.required` | Required. | مطلوب. | |
| `agentProfile.problem.tooLong` | At most {max} characters. | {max} حرفًا على الأكثر. | |
| `agentProfile.problem.email` | Enter an email address like name@example.com. | أدخل بريدًا إلكترونيًا مثل name@example.com. | |
| `agentProfile.problem.phone` | Use the international format, e.g. <ltr>+971501234567</ltr>. | استخدم الصيغة الدولية، مثل <ltr>+971501234567</ltr>. | |
| `agentProfile.problem.years` | Whole years, 0 to {max}. | سنوات كاملة، من 0 إلى {max}. | |
| `agentProfile.failed` | Couldn't save your profile | تعذّر حفظ ملفك | |
| `agentProfile.saved` | Profile saved | حُفظ الملف | |
| `agentProfile.unsaved` | You have unsaved changes | لديك تغييرات غير محفوظة | |
| `agentProfile.upToDate` | All changes saved | حُفظت كل التغييرات | |
| `agentProfile.discard` | Discard | تجاهل | |
| `agentProfile.save` | Save changes | حفظ التغييرات | |
| `agentProfile.experience.title` | Languages and experience | اللغات والخبرة | |
| `agentProfile.experience.body` | New leads can be matched to agents by language. | يمكن مطابقة العملاء المحتملين الجدد مع الوسطاء حسب اللغة. | |
| `agentProfile.languages.label` | Languages you speak | اللغات التي تتحدثها | |
| `agentProfile.languages.help` | Choose one to add it. | اختر لغة لإضافتها. | |
| `agentProfile.languages.invalid` | One of these isn't a language we know. Remove it and choose from the list. | إحدى هذه اللغات غير معروفة لدينا. أزلها واختر من القائمة. | |
| `agentProfile.years.label` | Years of experience | سنوات الخبرة | |

## Agent profile and figures (28)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `teamAgent.back` | Team | الفريق | |
| `teamAgent.memberSince` | Member since {date} | عضو منذ {date} | |
| `teamAgent.noMembership` | Not a member of this organization: a freelancer working with you. | ليس عضوًا في هذه المؤسسة: وسيط مستقل يعمل معكم. | |
| `teamAgent.noAccess.title` | You can't open agents' pages | لا يمكنك فتح صفحات الوسطاء | |
| `teamAgent.noAccess.body` | Owners, admins, managers and CRM operators see an agent's routing and figures. | يرى المالكون والمسؤولون والمديرون ومشغلو إدارة العملاء توجيه الوسيط وأرقامه. | |
| `teamAgent.notFound.title` | Agent not found | لم يتم العثور على الوسيط | |
| `teamAgent.notFound.body` | This agent isn't one of the organization's agents, or the link is wrong. | هذا الوسيط ليس من وسطاء المؤسسة، أو أن الرابط غير صحيح. | |
| `teamAgent.leads.title` | Leads | العملاء المحتملون | |
| `teamAgent.leads.open` | Their leads | عملاؤه المحتملون | |
| `teamAgent.routing.title` | Routing | التوجيه | |
| `teamAgent.routing.body` | Whether new leads go to them, and how many they may have open. | هل تصله العملاء المحتملون الجدد، وكم يمكن أن يكون لديه منهم مفتوحًا. | |
| `teamAgent.routing.limit` | Lead limit | حد العملاء المحتملين | |
| `teamAgent.routing.ownLimit` | Own limit: {n} | حده الخاص: {n} | |
| `teamAgent.routing.teamLimit` | Team limit: {n} | حد الفريق: {n} | |
| `teamAgent.routing.noLimit` | No limit | بلا حد | |
| `teamAgent.routing.accepts` | New leads | العملاء المحتملون الجدد | |
| `teamAgent.routing.yes` | Accepted | مقبولون | |
| `teamAgent.routing.pausedNow` | Paused | متوقف مؤقتًا | |
| `teamAgent.routing.readOnly` | Owners, admins and team managers change routing. | يغيّر المالكون والمسؤولون ومديرو الفرق التوجيه. | |
| `teamAgent.matching.title` | Matching | المطابقة | |
| `teamAgent.matching.body` | What new leads are matched on. | ما يُطابَق عليه العملاء المحتملون الجدد. | |
| `teamAgent.matching.edit` | Edit matching | تعديل المطابقة | |
| `teamAgent.figures.title` | Figures | الأرقام | |
| `teamAgent.figures.body` | Their replies, viewings and leads in this organization for the period. | ردوده ومعايناته وعملاؤه المحتملون في هذه المؤسسة خلال الفترة. | |
| `teamAgent.figures.onPerformance` | Compare on Performance | قارن في صفحة الأداء | |
| `teamAgent.figures.noAccess` | Your role doesn't include agents' figures. | لا يشمل دورك أرقام الوسطاء. | |
| `teamAgent.figures.none.title` | No figures for this agent | لا توجد أرقام لهذا الوسيط | |
| `teamAgent.figures.none.body` | Figures are kept for the organization's own agents. A freelancer from outside has none here. | تُحفظ الأرقام لوسطاء المؤسسة أنفسهم. الوسيط المستقل من الخارج ليس له أرقام هنا. | |

## Duplicate leads (30)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `leadDuplicates.title` | Duplicate leads | العملاء المحتملون المكررون | |
| `leadDuplicates.subtitle` | People with more than one lead in this organization. Merge two leads to keep one history. | أشخاص لديهم أكثر من عميل محتمل في هذه المؤسسة. ادمج اثنين للاحتفاظ بسجل واحد. | |
| `leadDuplicates.back` | Leads | العملاء المحتملون | |
| `leadDuplicates.noAccess.title` | You can't merge leads | لا يمكنك دمج العملاء المحتملين | |
| `leadDuplicates.noAccess.body` | Owners, admins, team managers and CRM operators find and merge duplicates. | يعثر المالكون والمشرفون ومديرو الفرق ومشغّلو CRM على التكرارات ويدمجونها. | |
| `leadDuplicates.empty.title` | No duplicates | لا توجد تكرارات | |
| `leadDuplicates.empty.body` | Nobody has more than one lead right now. | لا يوجد حاليًا شخص لديه أكثر من عميل محتمل. | |
| `leadDuplicates.count` | {count, plural, one {1 person} other {{shown} people}} | {count, plural, one {شخص واحد} two {شخصان} few {{shown} أشخاص} many {{shown} شخصًا} other {{shown} شخص}} | |
| `leadDuplicates.more` | Show more | عرض المزيد | |
| `leadDuplicates.leads` | {count, plural, one {# lead} other {# leads}} | {count, plural, one {عميل محتمل واحد} two {عميلان محتملان} few {# عملاء محتملين} many {# عميلًا محتملًا} other {# عميل محتمل}} | |
| `leadDuplicates.merge` | Merge… | دمج… | |
| `leadDuplicates.mergeNamed` | Merge leads of {phone} | دمج العملاء المحتملين للرقم {phone} | |
| `leadDuplicates.leadN` | Lead {n} | العميل المحتمل {n} | |
| `leadDuplicates.openN` | Open lead {n} of {phone} | فتح العميل المحتمل {n} للرقم {phone} | |
| `leadDuplicates.added` | Added {date} | أُضيف في {date} | |
| `leadDuplicates.failed` | Not merged | لم يتم الدمج | |
| `leadDuplicates.dialog.title` | Merge leads of {phone} | دمج العملاء المحتملين للرقم {phone} | |
| `leadDuplicates.dialog.body` | Choose the lead to keep. The other one is merged into it and deleted. This can't be undone. | اختر العميل المحتمل الذي تحتفظ به. يُدمج الآخر فيه ثم يُحذف. لا يمكن التراجع عن ذلك. | |
| `leadDuplicates.dialog.keep` | Keep | الاحتفاظ بـ | |
| `leadDuplicates.dialog.drop` | Merge and delete | دمج وحذف | |
| `leadDuplicates.dialog.option` | Lead {n} · {status} · {date} | العميل المحتمل {n} · {status} · {date} | |
| `leadDuplicates.dialog.keepSide` | Lead you keep | العميل المحتمل الذي تحتفظ به | |
| `leadDuplicates.dialog.dropSide` | Lead that will be deleted | العميل المحتمل الذي سيُحذف | |
| `leadDuplicates.dialog.moves` | Everything on the other lead moves to the one you keep: messages, enquiries, viewings, tasks, offers, team notes, kept listings and history. It takes the higher score, and the agent if it has none. | ينتقل كل ما في العميل المحتمل الآخر إلى الذي تحتفظ به: الرسائل والاستفسارات والمعاينات والمهام والعروض وملاحظات الفريق والإعلانات المحفوظة والسجل. ويأخذ التقييم الأعلى، والوكيل إن لم يكن له وكيل. | |
| `leadDuplicates.dialog.offerRule` | If both have an accepted offer on the same listing, the one on the lead you keep stands and the other is withdrawn. | إذا كان لكليهما عرض مقبول على الإعلان نفسه، يبقى عرض العميل المحتمل الذي تحتفظ به ويُسحب الآخر. | |
| `leadDuplicates.dialog.confirm` | Merge and delete | دمج وحذف | |
| `leadDuplicates.dialog.done` | {moved, plural, =0 {Leads merged} one {Leads merged · # message moved} other {Leads merged · # messages moved}} | {moved, plural, =0 {تم الدمج} one {تم الدمج · نُقلت رسالة واحدة} two {تم الدمج · نُقلت رسالتان} few {تم الدمج · نُقلت # رسائل} many {تم الدمج · نُقلت # رسالة} other {تم الدمج · نُقلت # رسالة}} | |
| `leadDuplicates.dialog.withdrawn` | {count, plural, one {# accepted offer was withdrawn: the kept lead already had one on that listing.} other {# accepted offers were withdrawn: the kept lead already had one on those listings.}} | {count, plural, one {سُحب عرض مقبول واحد: للعميل المحتمل المحتفَظ به عرض مقبول على الإعلان نفسه.} two {سُحب عرضان مقبولان: للعميل المحتمل المحتفَظ به عرضان مقبولان على الإعلانين نفسيهما.} few {سُحبت # عروض مقبولة: للعميل المحتمل المحتفَظ به عروض مقبولة على الإعلانات نفسها.} many {سُحب # عرضًا مقبولًا: للعميل المحتمل المحتفَظ به عروض مقبولة على الإعلانات نفسها.} other {سُحب # عرض مقبول: للعميل المحتمل المحتفَظ به عروض مقبولة على الإعلانات نفسها.}} | |
| `leadDuplicates.dialog.gone` | One of these leads no longer exists. Close this and check the list. | أحد هذين العميلين المحتملين لم يعد موجودًا. أغلق النافذة وراجع القائمة. | |
| `leadDuplicates.dialog.forbidden` | You can't merge leads in this organization. | لا يمكنك دمج العملاء المحتملين في هذه المؤسسة. | |

## Knowledge base (67)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `knowledge.title` | Knowledge base | قاعدة المعرفة | |
| `knowledge.subtitle` | Documents the AI assistant answers from, such as your FAQs and project notes. It uses them only in your organization's conversations and says where an answer came from. | مستندات يجيب منها المساعد الذكي، مثل الأسئلة الشائعة وملاحظات المشاريع. يستخدمها في محادثات مؤسستك فقط، ويذكر مصدر الإجابة. | |
| `knowledge.link` | Knowledge base | قاعدة المعرفة | |
| `knowledge.back` | AI assistant | المساعد الذكي | |
| `knowledge.add` | Add document | إضافة مستند | |
| `knowledge.usage` | {sources} of {maxSources} documents · {passages} of {maxPassages} passages | {sources} من {maxSources} مستندًا · {passages} من {maxPassages} مقطعًا | |
| `knowledge.full` | Your knowledge base is full. Delete a document to add another. | قاعدة المعرفة ممتلئة. احذف مستندًا لإضافة آخر. | |
| `knowledge.passageCount` | {count, plural, one {# passage} other {# passages}} | {count, plural, zero {لا مقاطع} one {مقطع واحد} two {مقطعان} few {# مقاطع} many {# مقطعًا} other {# مقطع}} | |
| `knowledge.replace` | Replace | استبدال | |
| `knowledge.replaceOf` | Replace {title} | استبدال {title} | |
| `knowledge.deleteOf` | Delete {title} | حذف {title} | |
| `knowledge.noAccess.title` | The knowledge base isn't available to you | قاعدة المعرفة غير متاحة لك | |
| `knowledge.noAccess.body` | The organization's owners and admins manage it. | يديرها مالكو المؤسسة ومسؤولوها. | |
| `knowledge.empty.title` | No documents yet | لا مستندات بعد | |
| `knowledge.empty.body` | Add your FAQs, payment plans or project notes, and the assistant can answer from them. | أضف الأسئلة الشائعة أو خطط الدفع أو ملاحظات المشاريع ليجيب المساعد منها. | |
| `knowledge.col.title` | Document | المستند | |
| `knowledge.col.state` | Status | الحالة | |
| `knowledge.col.passages` | Passages | المقاطع | |
| `knowledge.col.updated` | Updated | آخر تحديث | |
| `knowledge.col.actions` | Actions | الإجراءات | |
| `knowledge.state.ready` | Ready | جاهز | |
| `knowledge.state.preparing` | Being prepared | قيد التجهيز | |
| `knowledge.state.wordsOnly` | Found by exact words only | يُعثر عليه بالكلمات المطابقة فقط | |
| `knowledge.state.outdated` | May be outdated | قد يكون قديمًا | |
| `knowledge.passages.help` | The passages the assistant reads. Text may repeat from one to the next. | المقاطع التي يقرؤها المساعد. قد يتكرر النص بين مقطع وآخر. | |
| `knowledge.delete.title` | Delete this document? | حذف هذا المستند؟ | |
| `knowledge.delete.body` | The assistant will stop using “{title}” at once. This can't be undone. | سيتوقف المساعد عن استخدام «{title}» فورًا. لا يمكن التراجع عن ذلك. | |
| `knowledge.delete.confirm` | Delete | حذف | |
| `knowledge.delete.done` | Document deleted | حُذف المستند | |
| `knowledge.form.addTitle` | Add a document | إضافة مستند | |
| `knowledge.form.replaceTitle` | Replace a document | استبدال مستند | |
| `knowledge.form.replaceHelp` | The new content replaces all of the old content. | يحل المحتوى الجديد محل المحتوى القديم كله. | |
| `knowledge.form.title` | Title | العنوان | |
| `knowledge.form.titleHelp` | The assistant shows it as the source of an answer. | يعرضه المساعد مصدرًا للإجابة. | |
| `knowledge.form.content` | Content | المحتوى | |
| `knowledge.form.modeText` | Paste text | لصق نص | |
| `knowledge.form.modeFile` | Upload a file | رفع ملف | |
| `knowledge.form.text` | Text | النص | |
| `knowledge.form.textHelp` | Up to {max} characters. Headings (# Heading) help the assistant find the right part. | حتى {max} حرف. تساعد العناوين (# عنوان) المساعد على إيجاد الجزء المناسب. | |
| `knowledge.form.file` | File | الملف | |
| `knowledge.form.fileHelp` | Text (.txt), Markdown (.md) or PDF, up to {max} characters. Scanned PDFs can't be read. | نص (.txt) أو Markdown (.md) أو PDF، حتى {max} حرف. لا يمكن قراءة ملفات PDF الممسوحة ضوئيًا. | |
| `knowledge.form.privacy` | The assistant can quote everything here to customers, including phone numbers and email addresses. Leave out anything private. | قد ينقل المساعد كل ما هنا إلى العملاء، بما في ذلك أرقام الهواتف وعناوين البريد الإلكتروني. لا تضف أي معلومات خاصة. | |
| `knowledge.form.language` | Language | اللغة | |
| `knowledge.form.reviewBy` | Check again by | المراجعة قبل | |
| `knowledge.form.reviewByHelp` | After this day, answers say the information may be outdated. | بعد هذا اليوم تذكر الإجابات أن المعلومات قد تكون قديمة. | |
| `knowledge.form.add` | Add document | إضافة المستند | |
| `knowledge.form.replace` | Replace document | استبدال المستند | |
| `knowledge.form.added` | Document added | أُضيف المستند | |
| `knowledge.form.replaced` | Document replaced | استُبدل المستند | |
| `knowledge.form.error.required` | Required. | مطلوب. | |
| `knowledge.form.error.tooLong` | Too long: at most {max} characters. | طويل جدًا: {max} حرف على الأكثر. | |
| `knowledge.form.error.fileType` | Choose a .txt, .md or .pdf file. | اختر ملف ‎.txt أو ‎.md أو ‎.pdf. | |
| `knowledge.form.error.fileSize` | This file is too large. | هذا الملف كبير جدًا. | |
| `knowledge.form.error.fileEmpty` | This file is empty. | هذا الملف فارغ. | |
| `knowledge.form.error.day` | Enter a valid date. | أدخل تاريخًا صحيحًا. | |
| `knowledge.form.error.region` | Your organization keeps its data in its own region, where the knowledge base isn't available yet. | تحتفظ مؤسستك ببياناتها في منطقتها، وقاعدة المعرفة غير متاحة هناك بعد. | |
| `knowledge.form.error.throttled` | Too many documents saved in the last hour. Try again later. | حُفظت مستندات كثيرة في الساعة الأخيرة. حاول لاحقًا. | |
| `knowledge.form.error.titleTaken` | You already have a document with this title. Choose another title, or replace that document. | لديك مستند بهذا العنوان. اختر عنوانًا آخر أو استبدل ذلك المستند. | |
| `knowledge.form.error.notPdf` | This file isn't a real PDF. Choose a .txt, .md or .pdf file. | هذا الملف ليس PDF حقيقيًا. اختر ملف ‎.txt أو ‎.md أو ‎.pdf. | |
| `knowledge.form.error.notUtf8` | This file isn't UTF-8 text. Save it as UTF-8 and try again. | هذا الملف ليس نص UTF-8. احفظه بترميز UTF-8 وأعد المحاولة. | |
| `knowledge.form.error.tooManyPages` | This PDF has more than {max} pages. Split it into smaller files. | يحتوي هذا الملف على أكثر من {max} صفحة. قسّمه إلى ملفات أصغر. | |
| `knowledge.form.error.noText` | This PDF has no text, so it may be a scan. Upload a PDF with text, or paste the text. | لا نص في ملف PDF هذا، وقد يكون ممسوحًا ضوئيًا. ارفع ملفًا فيه نص أو الصق النص. | |
| `knowledge.form.error.locked` | This PDF is locked with a password. Upload an unlocked copy. | ملف PDF هذا محمي بكلمة مرور. ارفع نسخة غير محمية. | |
| `knowledge.form.error.unreadable` | This PDF couldn't be read. It may be damaged. | تعذّرت قراءة ملف PDF هذا، وقد يكون تالفًا. | |
| `knowledge.form.error.active` | PDFs with scripts, attachments or embedded actions aren't accepted. | لا تُقبل ملفات PDF التي تحتوي على نصوص برمجية أو مرفقات أو إجراءات مضمّنة. | |
| `knowledge.form.error.harmful` | This file was flagged as harmful, so it wasn't accepted. | صُنّف هذا الملف ضارًا، لذا لم يُقبل. | |
| `knowledge.form.error.cantCheck` | Files can't be checked right now. Try again later. | لا يمكن فحص الملفات الآن. حاول لاحقًا. | |

## Languages (3)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `ui.languages.add` | Add a language | إضافة لغة | |
| `ui.languages.remove` | Remove {name} | إزالة {name} | |
| `ui.languages.full` | At most {max} languages. | {max} لغات على الأكثر. | |

## Console: billing (83)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `admin.billing.title` | Billing & revenue | الفوترة والإيرادات | |
| `admin.billing.subtitle` | Payments received outside Stripe, the plans they pay for, and the platform's revenue. | الدفعات المستلمة خارج Stripe والخطط التي تغطيها وإيرادات المنصة. | |
| `admin.billing.record` | Record a payment | تسجيل دفعة | |
| `admin.billing.invoices` | Invoices | الفواتير | |
| `admin.billing.filter.org` | Organization | المؤسسة | |
| `admin.billing.filter.from` | Paid from | مدفوعة من | |
| `admin.billing.filter.to` | Paid until | مدفوعة حتى | |
| `admin.billing.filter.backwards` | This is after the last day. | هذا بعد اليوم الأخير. | |
| `admin.billing.caption` | Recorded invoices, newest payment first | الفواتير المسجلة، الأحدث دفعًا أولًا | |
| `admin.billing.col.org` | Organization | المؤسسة | |
| `admin.billing.col.amount` | Amount | المبلغ | |
| `admin.billing.col.paid` | Paid on | تاريخ الدفع | |
| `admin.billing.col.period` | Paid period | الفترة المدفوعة | |
| `admin.billing.col.reference` | Reference | المرجع | |
| `admin.billing.col.actions` | Actions | إجراءات | |
| `admin.billing.range` | {start} – {end} | {start} – {end} | |
| `admin.billing.details` | Details | التفاصيل | |
| `admin.billing.detailsFor` | Details of invoice {reference} | تفاصيل الفاتورة {reference} | |
| `admin.billing.empty.title` | No invoices yet | لا فواتير بعد | |
| `admin.billing.empty.body` | Record a payment when an organization pays by bank transfer. | سجّل دفعة عندما تدفع مؤسسة بتحويل مصرفي. | |
| `admin.billing.emptyFiltered` | No invoices match these filters | لا فواتير تطابق عوامل التصفية | |
| `admin.billing.revenueNote` | Invoices recorded above are not included. | لا تشمل الفواتير المسجلة أعلاه. | |
| `admin.billing.org.plan` | Plan | الخطة | |
| `admin.billing.org.paysBy` | Pays by | طريقة الدفع | |
| `admin.billing.org.market` | Market | السوق | |
| `admin.billing.org.subscription` | Subscription | الاشتراك | |
| `admin.billing.org.none` | None yet | لا يوجد بعد | |
| `admin.billing.org.paidUntil` | Paid until | مدفوع حتى | |
| `admin.billing.org.endsOn` | Ends on | ينتهي في | |
| `admin.billing.org.open` | Open organization | فتح المؤسسة | |
| `admin.billing.org.missing` | This organization doesn't exist. | هذه المؤسسة غير موجودة. | |
| `admin.billing.status.active` | Active | نشط | |
| `admin.billing.status.trialing` | Trial | تجريبي | |
| `admin.billing.status.past_due` | Payment overdue | دفعة متأخرة | |
| `admin.billing.status.incomplete` | Incomplete | غير مكتمل | |
| `admin.billing.status.cancelled` | Cancelled | ملغى | |
| `admin.billing.gateway.manual` | Invoice | فاتورة | |
| `admin.billing.gateway.stripe` | Stripe | Stripe | |
| `admin.billing.gateway.safepay` | Safepay | Safepay | |
| `admin.billing.gateway.bsecure` | bSecure | bSecure | |
| `admin.billing.invoiceTitle` | Invoice {reference} | الفاتورة {reference} | |
| `admin.billing.invoiceBody` | A financial record: only the note can change. To correct it, record another payment. | سجل مالي: لا يمكن تغيير سوى الملاحظة. لتصحيحه، سجّل دفعة أخرى. | |
| `admin.billing.recordedBy` | Recorded by | سجّلها | |
| `admin.billing.recordedOn` | Recorded on | تاريخ التسجيل | |
| `admin.billing.note.label` | Note | ملاحظة | |
| `admin.billing.note.help` | For staff only. Up to 500 characters. | للموظفين فقط. حتى 500 حرف. | |
| `admin.billing.note.save` | Save note | حفظ الملاحظة | |
| `admin.billing.note.saved` | Note saved | حُفظت الملاحظة | |
| `admin.billing.note.failed` | Note not saved | لم تُحفظ الملاحظة | |
| `admin.billing.form.title` | Record a payment | تسجيل دفعة | |
| `admin.billing.form.body` | For a payment you have received. The plan starts as soon as you confirm. | لدفعة استلمتها. تبدأ الخطة فور التأكيد. | |
| `admin.billing.form.org` | Organization | المؤسسة | |
| `admin.billing.form.plan` | Plan | الخطة | |
| `admin.billing.form.choosePlan` | Choose a plan | اختر خطة | |
| `admin.billing.form.months` | Months paid for | عدد الأشهر المدفوعة | |
| `admin.billing.form.monthsHelp` | 1 to 24 | من 1 إلى 24 | |
| `admin.billing.form.amount` | Amount received | المبلغ المستلم | |
| `admin.billing.form.amountHelp` | For the whole period | عن الفترة كاملة | |
| `admin.billing.form.currency` | Currency | العملة | |
| `admin.billing.form.reference` | Payment reference | مرجع الدفع | |
| `admin.billing.form.referenceHelp` | From the bank transfer or receipt. Each one is recorded once. | من التحويل المصرفي أو الإيصال. يُسجَّل كل مرجع مرة واحدة. | |
| `admin.billing.form.paid` | Paid on | تاريخ الدفع | |
| `admin.billing.form.review` | Review | مراجعة | |
| `admin.billing.form.back` | Back | رجوع | |
| `admin.billing.form.confirm` | Record and activate | تسجيل وتفعيل | |
| `admin.billing.form.reviewTitle` | Check before you record | تحقق قبل التسجيل | |
| `admin.billing.form.reviewBody` | An invoice can't be changed or deleted afterwards. | لا يمكن تغيير الفاتورة أو حذفها بعد ذلك. | |
| `admin.billing.form.expected` | Expected paid period | الفترة المدفوعة المتوقعة | |
| `admin.billing.form.effectTitle` | This takes effect at once | يسري هذا فورًا | |
| `admin.billing.form.effect` | The organization moves to the {plan} plan now. | تنتقل المؤسسة إلى الخطة «{plan}» الآن. | |
| `admin.billing.form.replaces` | Its current {from} plan was paid until {date}. It becomes {to} today, and the new months are added after that date. | خطتها الحالية «{from}» مدفوعة حتى {date}. تصبح «{to}» اليوم، وتُضاف الأشهر الجديدة بعد ذلك التاريخ. | |
| `admin.billing.form.stripeTitle` | This organization pays by Stripe | تدفع هذه المؤسسة عبر Stripe | |
| `admin.billing.form.stripe` | Its market pays online, so a payment can't be recorded here. | يدفع سوقها عبر الإنترنت، لذا لا يمكن تسجيل دفعة هنا. | |
| `admin.billing.form.done` | Payment recorded. {name} is on the {plan} plan. | سُجّلت الدفعة. {name} على الخطة «{plan}». | |
| `admin.billing.form.failed` | Not recorded | لم تُسجَّل | |
| `admin.billing.form.unsureTitle` | We don't know if it was recorded | لا نعرف إن كانت قد سُجّلت | |
| `admin.billing.form.unsure` | The answer didn't arrive. Try again: the same reference can't be recorded twice. | لم يصل الرد. حاول مجددًا: لا يمكن تسجيل المرجع نفسه مرتين. | |
| `admin.billing.form.error.required` | Required. | مطلوب. | |
| `admin.billing.form.error.amount` | Enter an amount above zero, with at most two decimals. | أدخل مبلغًا أكبر من صفر، بمنزلتين عشريتين على الأكثر. | |
| `admin.billing.form.error.currency` | Three letters, such as PKR. | ثلاثة أحرف، مثل PKR. | |
| `admin.billing.form.error.months` | A whole number from 1 to 24. | عدد صحيح من 1 إلى 24. | |
| `admin.billing.form.error.future` | This day is in the future. | هذا اليوم في المستقبل. | |
| `admin.billing.form.error.duplicate` | A payment with this reference was already recorded. | سُجّلت دفعة بهذا المرجع من قبل. | |

## Enquiry threads in the inbox (session 69) (23)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `inbox.thread.photoHidden` | Photo. It shows while you both share contact details. | صورة. تظهر ما دام كلاكما يشارك بيانات التواصل. | |
| `inbox.thread.more` | More actions | إجراءات أخرى | |
| `inbox.thread.cancel` | Cancel | إلغاء | |
| `inbox.thread.both` | You both share contact details. | يشارك كلاكما بيانات التواصل. | |
| `inbox.thread.mine` | You share your contact details. They don't share theirs. | أنت تشارك بيانات التواصل. الطرف الآخر لا يشارك بياناته. | |
| `inbox.thread.share` | Share contact details | مشاركة بيانات التواصل | |
| `inbox.thread.shareTitle` | Share your contact details? | هل تريد مشاركة بيانات التواصل؟ | |
| `inbox.thread.shareBody` | They'll see the assigned agent's WhatsApp number or your organization's phone number. While you both share, you see their name and number, and you can send each other photos. You can stop at any time. | سيرى الطرف الآخر رقم واتساب الوكيل المعيّن أو رقم هاتف مؤسستك. ما دام كلاكما يشارك، ترى اسمه ورقمه ويمكنكما تبادل الصور. يمكنك إيقاف المشاركة في أي وقت. | |
| `inbox.thread.shareBodyOwn` | They'll see your name and phone number. While you both share, you see theirs, and you can send each other photos. You can stop at any time. | سيرى الطرف الآخر اسمك ورقم هاتفك. ما دام كلاكما يشارك، ترى بياناته ويمكنكما تبادل الصور. يمكنك إيقاف المشاركة في أي وقت. | |
| `inbox.thread.shareConfirm` | Share | مشاركة | |
| `inbox.thread.stop` | Stop sharing | إيقاف المشاركة | |
| `inbox.thread.report` | Report | إبلاغ | |
| `inbox.thread.reportBody` | A moderator may read this conversation. The other person isn't told who reported it. | قد يقرأ مشرف هذه المحادثة. لا يُخبَر الطرف الآخر بمن أبلغ. | |
| `inbox.thread.block` | Block person | حظر الشخص | |
| `inbox.thread.blockTitle` | Block this person? | هل تريد حظر هذا الشخص؟ | |
| `inbox.thread.blockBody` | All their enquiries to you close, you stop sharing your contact details, and they can't send you new enquiries. You can unblock them later. | ستُغلق كل استفساراته إليك، وتتوقف مشاركة بيانات التواصل معه، ولن يتمكن من إرسال استفسارات جديدة إليك. يمكنك إلغاء الحظر لاحقًا. | |
| `inbox.thread.blockConfirm` | Block | حظر | |
| `inbox.thread.blockDone` | Person blocked | حُظر الشخص | |
| `inbox.thread.unblock` | Unblock | إلغاء الحظر | |
| `inbox.thread.unblockTitle` | Unblock this person? | هل تريد إلغاء حظر هذا الشخص؟ | |
| `inbox.thread.unblockBody` | They can send you new enquiries again. Closed enquiries stay closed. | سيتمكن من إرسال استفسارات جديدة إليك. تبقى الاستفسارات المغلقة مغلقة. | |
| `inbox.thread.unblockDone` | Person unblocked | أُلغي حظر الشخص | |
| `consumer.thread.photo.hidden` | Photo. It shows while you both share contact details. | صورة. تظهر ما دام كلاكما يشارك بيانات التواصل. | |

## Team: agent applications (session 76) (22)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `teamPage.tabs.applications` | Applications | الطلبات | |
| `teamPage.tabs.applicationsCount` | Applications ({count}) | الطلبات ({count}) | |
| `teamPage.applications.empty` | No applications waiting | لا توجد طلبات بانتظار المراجعة | |
| `teamPage.applications.emptyBody` | Agents who apply to join your organization from the sign-up page appear here for you to approve or reject. | يظهر هنا الوكلاء الذين يتقدمون للانضمام إلى مؤسستك من صفحة التسجيل لتوافق عليهم أو ترفضهم. | |
| `teamPage.applications.pending` | Waiting for you | بانتظارك | |
| `teamPage.applications.licence` | Licence <number></number> | الترخيص <number></number> | |
| `teamPage.applications.noLicence` | No licence number given | لم يُذكر رقم ترخيص | |
| `teamPage.applications.experience` | {years, plural, =0 {New to real estate} one {# year of experience} other {# years of experience}} | {years, plural, =0 {جديد في العقارات} one {سنة خبرة واحدة} two {سنتا خبرة} few {# سنوات خبرة} many {# سنة خبرة} other {# سنة خبرة}} | |
| `teamPage.applications.applied` | Applied {date} | تقدّم في {date} | |
| `teamPage.applications.approve` | Approve | موافقة | |
| `teamPage.applications.reject` | Reject | رفض | |
| `teamPage.applications.approveTitle` | Approve this agent? | الموافقة على هذا الوكيل؟ | |
| `teamPage.applications.approveBody` | {name} joins your team as an agent, can sign in, and takes one agent seat on your plan. | ينضم {name} إلى فريقك كوكيل، ويمكنه تسجيل الدخول، ويشغل مقعد وكيل واحدًا في خطتك. | |
| `teamPage.applications.approved` | {name} has joined your team | انضم {name} إلى فريقك | |
| `teamPage.applications.rejectTitle` | Reject this application? | رفض هذا الطلب؟ | |
| `teamPage.applications.rejectBody` | {name} is told the application was not accepted, with your reason, and can’t sign in. | سيُبلَّغ {name} بأن الطلب لم يُقبل مع ذكر السبب، ولن يتمكن من تسجيل الدخول. | |
| `teamPage.applications.reason` | Reason | السبب | |
| `teamPage.applications.reasonHelp` | Sent to the applicant. Up to 500 characters. | يُرسل إلى مقدّم الطلب. حتى 500 حرف. | |
| `teamPage.applications.reasonRequired` | Say why the application is not accepted. | اذكر سبب عدم قبول الطلب. | |
| `teamPage.applications.rejected` | Application from {name} rejected | تم رفض طلب {name} | |
| `teamPage.applications.noSeat` | Your plan has no free agent seat. Upgrade in Billing, or remove an agent, then approve again. | لا يوجد مقعد وكيل متاح في خطتك. قم بالترقية من صفحة الفوترة أو أزل وكيلًا، ثم وافق مرة أخرى. | |
| `teamPage.applications.alreadyDecided` | Someone already decided this application. The list has been refreshed. | اتخذ شخص آخر قرارًا بشأن هذا الطلب. تم تحديث القائمة. | |

## Integrations: why a test failed (session 77) (8)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `orgTools.integrations.test.noneBody` | The portal accepted the key, but this account has no listings yet. | قبلت البوابة المفتاح، لكن لا توجد عقارات في هذا الحساب بعد. | |
| `orgTools.integrations.test.error` | The portal couldn't be read | تعذّرت قراءة البوابة | |
| `orgTools.integrations.test.reasons.auth` | The portal refused the key. Check it, save it again, then test. | رفضت البوابة المفتاح. تحقّق منه واحفظه مرة أخرى، ثم أعد الاختبار. | |
| `orgTools.integrations.test.reasons.not_found` | Nothing answers at the feed address. Check the address. | لا شيء يستجيب على عنوان الخلاصة. تحقّق من العنوان. | |
| `orgTools.integrations.test.reasons.rejected` | The portal rejected the request. Check the key, the address and the field mapping. | رفضت البوابة الطلب. تحقّق من المفتاح والعنوان وربط الحقول. | |
| `orgTools.integrations.test.reasons.unreachable` | The portal couldn't be reached. Try again in a few minutes. | تعذّر الوصول إلى البوابة. حاول مرة أخرى بعد بضع دقائق. | |
| `orgTools.integrations.test.reasons.bad_response` | The address answered, but not with a listing feed. Check the address. | استجاب العنوان، لكن ليس بخلاصة عقارات. تحقّق من العنوان. | |
| `orgTools.integrations.test.reasons.other` | Check the key and address, then try again. | تحقّق من المفتاح والعنوان، ثم حاول مرة أخرى. | |

## Platform admins without a role (session 78) (1)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `admin.admins.withoutRoleBody` | Without a role an admin account can't use the console. Give each one the role they need. | لا يستطيع حساب المسؤول بلا دور استخدام لوحة التحكم. امنح كل حساب الدور الذي يحتاجه. | |

## Listing page: other listings of the property (session 79) (3)

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `publicListing.copies.title` | Also listed | معروض أيضًا | |
| `publicListing.copies.hint` | Other listings of what looks like the same property. | إعلانات أخرى لما يبدو أنه العقار نفسه. | |
| `publicListing.copies.more` | {count, plural, one {and # more} other {and # more}} | {count, plural, one {وإعلان آخر} two {وإعلانان آخران} few {و# إعلانات أخرى} many {و# إعلانًا آخر} other {و# إعلان آخر}} | |

Session 80 (audit trail; the kinds of action moved unchanged from the system log):

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `admin.system.audit.filter.kind` | Kind of action | نوع الإجراء | |
| `admin.system.audit.filter.actor` | By (phone or user ID) | بواسطة (الهاتف أو معرّف المستخدم) | |
| `admin.system.audit.filter.actorHelp` | Part of the phone number, or the exact user ID. | جزء من رقم الهاتف، أو معرّف المستخدم بالضبط. | |
| `admin.system.audit.actorPhone` | Phone | الهاتف | |

Session 81 (security events are read from the audit trail):

| Key | English | Arabic | OK / change |
|---|---|---|---|
| `admin.system.security.chain.help` | Recomputes the fingerprints of the newest audit trail events, which include these, to show whether any of them was changed or removed. | يعيد حساب بصمات أحدث أحداث سجل التدقيق، ومنها هذه الأحداث، ليبيّن هل غُيّر أي منها أو حُذف. | |
