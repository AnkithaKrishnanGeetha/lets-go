# Let's Go? – User Flow (MVP)

Version 1.0 · 15 December 2026
Based on: `requirements.md` v1.6 · screens S1–S14 and dialogs/toasts D1–D7 (Technical Handoff §12)
Visual version: Miro board "Let's Go? – User flow (MVP)" (same diagrams)

**How to read this:** happy path and key decisions per flow; edge cases are listed under each diagram. S1–S14 = screens, D1–D7 = dialogs and toasts. Plan B is owner only. If this file and the Miro board disagree, update both.

**Legend (node styles in every diagram)**

| Style | Meaning |
|---|---|
| Rounded pill (green) | Start or end point |
| Rectangle (yellow) | Screen (S1–S14) |
| Diamond (blue) | Decision |
| Rectangle (grey) | App working: system step or message |
| Rectangle (orange) | Dialog or toast (D1–D7) |
| Double-edged box (purple) | Link to another flow |
| Dotted line | Via the tab bar |

---

## Overview: the MVP loop

Create trip → view trip → trigger Plan B → accept an option → share the plan.

```mermaid
flowchart LR
classDef screen fill:#FFE86D,stroke:#CBB333,color:#574900
classDef decision fill:#9CE6FF,stroke:#4FB1D3,color:#1C4657
classDef terminator fill:#B3E65F,stroke:#84AC43,color:#2F440B
classDef system fill:#DDDDD8,stroke:#A8A8A0,color:#434339
classDef dialog fill:#FFB575,stroke:#CA7933,color:#542700
classDef flowref fill:#B8ACFB,stroke:#7D6DD4,color:#231266
start(["New visitor opens the app"]):::terminator
ret(["Owner opens owner link"]):::terminator
comp(["Companion opens share link"]):::terminator
s1["S1 Landing"]:::screen
s2["S2 Create trip"]:::screen
fa[["Flow A Create a trip"]]:::flowref
s3["S3 Trip saved<br/>Copy link, Email it to me"]:::dialog
valid{"Link valid?"}:::decision
valid2{"Link valid?"}:::decision
s13["S13 Trip not found"]:::screen
s4["S4 Trip overview<br/>Trip tab"]:::screen
s5["S5 Daily view<br/>Today tab"]:::screen
fc[["Flow C Plan B"]]:::flowref
d6["D6 Plan updated.<br/>Your group sees it when they reload the link."]:::dialog
s11["S11 Share tab"]:::screen
send["Owner sends share link<br/>Copy link or Share via"]:::system
cv["S4 and S5 view only<br/>Today and Trip tabs"]:::screen
s9[["Flow E Edit trip S9"]]:::flowref
s10[["Flow E Settings S10, delete"]]:::flowref
start --> s1
s1 -->|Start a trip| s2
s2 -.- fa
s2 -->|Save trip| s3
s3 -->|Go to my trip| s4
ret --> valid
valid -->|yes| s4
valid -->|no| s13
s4 -->|day card, Open today| s5
s5 -->|Something changed? or Plan B for rain| fc
fc -->|option confirmed| d6
d6 --> s5
s4 -.->|Share tab| s11
s11 --> send
send --> comp
comp --> valid2
valid2 -->|yes| cv
valid2 -->|no| s13
s4 -->|Edit trip| s9
s4 -.->|Settings tab| s10
```

**Edge cases**
- Invalid, deleted or expired link → S13 "This trip doesn't exist or was deleted", link to the landing page.
- Today tab greyed out outside the trip dates (hint "Your trip starts on 13 June"); days open from the Trip tab.
- No tab bar on S1, S2, S12. Companions see only the Today and Trip tabs and a "View only" banner.
- JavaScript off → "Please enable JavaScript to use Let's Go?".

---

## Flow A: Create a trip

REQ-1.1 to 1.4, 4.1, 4.4.

```mermaid
flowchart TD
classDef screen fill:#FFE86D,stroke:#CBB333,color:#574900
classDef decision fill:#9CE6FF,stroke:#4FB1D3,color:#1C4657
classDef terminator fill:#B3E65F,stroke:#84AC43,color:#2F440B
classDef system fill:#DDDDD8,stroke:#A8A8A0,color:#434339
classDef dialog fill:#FFB575,stroke:#CA7933,color:#542700
s1(["S1 Landing"]):::terminator
s2["S2 Create trip<br/>text box with faded sample, trip form"]:::screen
read["Reading your plan<br/>AI extracts destination, dates, group, transport, activities"]:::system
ok{"Plan read within 30 s?"}:::decision
fail["We couldn't read your plan.<br/>Please fill in the form. Try again"]:::system
fill["Empty fields filled, marked From your text<br/>unmatched places marked Location unknown"]:::system
conflict{"Text differs from a value<br/>the user already entered?"}:::decision
ask["Note: Your text says X. Use that?<br/>Use it or Keep mine"]:::system
form["Trip form: destination, dates, adults, children,<br/>transport, activities, auto-deletion checkbox"]:::screen
valid{"Mandatory fields valid?"}:::decision
hl["Fields highlighted with a clear message, nothing saved"]:::system
save["Trip saved: deletion date set,<br/>owner link and share link created"]:::system
s3["S3 Trip saved dialog<br/>Copy link, Email it to me, Go to my trip"]:::dialog
mail["User's own email app opens<br/>with subject and owner link"]:::system
s4(["S4 Trip overview"]):::terminator
s1 -->|Start a trip| s2
s2 -->|pastes a plan| read
s2 -->|types a plan, taps Use my plan| read
s2 -->|fills the form directly| form
read --> ok
ok -->|no| fail
fail -->|Try again| read
fail -->|uses the form| form
ok -->|yes| fill
fill --> conflict
conflict -->|yes| ask
ask --> form
conflict -->|no| form
form -->|Save trip| valid
valid -->|no| hl
hl --> form
valid -->|yes| save
save --> s3
s3 -->|Email it to me| mail
mail --> s3
s3 -->|Go to my trip| s4
```

**Edge cases**
- Text with no trip in it → "We couldn't find a trip in this text. Please fill in the form."
- Dates in the past → allowed, with a warning. More than 14 days → asked to shorten the dates.
- Several destinations → the first is used, with a note.
- Activity without a time → "Anytime" at the end of the day.
- Text over 5,000 characters → input stops at the limit.
- Paste and button tapped quickly → one fill request only.
- No activities → days stay empty; Plan B still works ("Ideas for now").
- No email app set up → "Email it to me" may do nothing; "Copy link" stays as the fallback.

---

## Flow B: Open and follow the trip

REQ-1.5, 1.7, 3.1, 3.2.

```mermaid
flowchart TD
classDef screen fill:#FFE86D,stroke:#CBB333,color:#574900
classDef decision fill:#9CE6FF,stroke:#4FB1D3,color:#1C4657
classDef terminator fill:#B3E65F,stroke:#84AC43,color:#2F440B
classDef system fill:#DDDDD8,stroke:#A8A8A0,color:#434339
classDef flowref fill:#B8ACFB,stroke:#7D6DD4,color:#231266
own(["Owner opens owner link"]):::terminator
valid{"Link valid and trip exists?"}:::decision
s13["S13 Trip not found"]:::screen
s4["S4 Trip overview, Trip tab<br/>trip info, deletion date, day cards"]:::screen
today{"Is today within the trip dates?"}:::decision
on["Today tab active, today's card highlighted,<br/>Open today shown"]:::system
off["Today tab greyed out with a hint,<br/>no Open today"]:::system
s5["S5 Daily view<br/>activities in time order, Anytime last"]:::screen
wx{"Date within the next 7 days?"}:::decision
fc["Hourly weather 07:00 to 22:00"]:::system
later["Forecast available closer to the date"]:::system
past["Past date: no forecast"]:::system
rain{"Outdoor activity in an hour<br/>with rain 50% or more?"}:::decision
flag["Rain likely label and Plan B for rain"]:::system
flowC[["Flow C Plan B"]]:::flowref
flowE[["Flow E Edit trip"]]:::flowref
own --> valid
valid -->|no| s13
valid -->|yes| s4
s4 --> today
today -->|yes| on
today -->|no| off
on -->|Today tab, Open today or a day card| s5
off -->|day card| s5
s5 --> wx
wx -->|yes| fc
wx -->|more than 7 days ahead| later
wx -->|in the past| past
fc --> rain
rain -->|yes| flag
flag -->|Plan B for rain| flowC
s5 -->|Something changed?| flowC
s5 -->|Previous or Next day| s5
s5 -->|Edit trip on a free slot| flowE
s4 -->|Edit trip| flowE
```

**Edge cases**
- Weather service fails → the day works without weather and shows "Weather unavailable".
- Empty day → "No plans yet. Need ideas?" with the "Something changed?" button.
- First or last day → Previous or Next is hidden. A 14-day trip scrolls on S4.
- "Location unknown" activity → shown without travel information.
- Trip deleted while open → the next action shows "This trip was deleted".
- Companions see the same S4 and S5 without Plan B (Flow D).

---

## Flow C: Plan B (the core loop)

Owner link only. REQ-2.1 to 2.6.

```mermaid
flowchart TD
classDef screen fill:#FFE86D,stroke:#CBB333,color:#574900
classDef decision fill:#9CE6FF,stroke:#4FB1D3,color:#1C4657
classDef terminator fill:#B3E65F,stroke:#84AC43,color:#2F440B
classDef system fill:#DDDDD8,stroke:#A8A8A0,color:#434339
classDef dialog fill:#FFB575,stroke:#CA7933,color:#542700
s5(["S5 Daily view, owner link"]):::terminator
s6["S6 What happened?<br/>5 reasons, free text, Next up: activity"]:::screen
txt{"Text empty?"}:::decision
msg["Choose a reason or describe what happened"]:::system
loc{"Location available?"}:::decision
s7["S7 Where are you?<br/>Use my location, enter a place, skip"]:::screen
s8a["S8a Finding options<br/>places, travel times, weather, 4 checks, AI picks"]:::system
res{"Valid options found?"}:::decision
err["Something went wrong. Try again"]:::system
s8b["S8b Options: 2 to 3 cards<br/>check badges, Choose this"]:::screen
ref{"Refreshed 3 times<br/>or nothing new?"}:::decision
none["No suitable places found nearby<br/>or That's all we found nearby"]:::screen
ap{"Already planned on<br/>another day or later today?"}:::decision
d1["D1 Confirm Plan B<br/>Please check any booked activities"]:::dialog
d2["D2 Move it to today, Keep both, Cancel"]:::dialog
aff{"Affected activity today?"}:::decision
rep["Replace it at the current time, marked Plan B"]:::system
add["Add as a new activity now, marked Plan B"]:::system
move["Replace or add today, remove from the other day, free slot there"]:::system
d6["D6 toast: Plan updated.<br/>Your group sees it when they reload the link."]:::dialog
d7["D7 toast: Moved from Sunday. Sunday now has a free slot. See Sunday"]:::dialog
done(["Back on S5, new activity marked Plan B"]):::terminator
s5 -->|Something changed?| s6
s5 -->|Plan B for rain on a Rain likely activity| loc
s6 -->|tap a reason, typed text sent along| loc
s6 -->|Find Plan B| txt
txt -->|yes| msg
msg --> s6
txt -->|no| loc
loc -->|yes| s8a
loc -->|no, or first Plan B| s7
s7 --> s8a
s8a --> res
res -->|1 to 3| s8b
res -->|none| none
res -->|error or offline; over 60 s is a later release| err
err -->|Try again| s8a
s8b -->|Show other options| ref
ref -->|no| s8a
ref -->|yes| none
none -->|Change reason| s6
none -->|Change location| s7
s8b -->|Choose this| ap
ap -->|no| d1
ap -->|yes| d2
d1 -->|Confirm| aff
d1 -->|Cancel| s8b
d2 -->|Keep both| aff
d2 -->|Move it to today| move
d2 -->|Cancel| s8b
aff -->|yes| rep
aff -->|no| add
rep --> d6
add --> d6
move --> d7
d6 --> done
d7 --> done
```

**Notes**
- "Plan B for rain" skips only the reason sheet (S6): reason (rain) and activity are already known. Every Plan B still goes through the location check.
- "Keep both" in D2 behaves like a normal confirm; the other day stays unchanged.

**Edge cases**
- S8b also shows "Change reason" and "Change location" below the cards.
- Only 1 valid option → shown with "Only a few options fit right now".
- Opening hours unknown → still shown, with a warning instead of the Open badge.
- Already planned → card note "Already planned: Sun at 15:00". Later today → "Move it earlier". Visited on an earlier day → note only, normal D1.
- Plan B tapped twice quickly → one request only.
- Choose this again after a choice in the same session (another card, also from an earlier set) → the activity of the earlier choice is changed to the new one, no second activity; the same card again changes nothing while its activity is still in the plan, and adds it again if that activity was deleted (REQ-2.6).
- Offline → "You're offline. Plan B needs an internet connection."
- Outside the trip dates → Plan B is not available: the button is disabled with a short message; the dates are changed in Edit trip.
- Trip deleted meanwhile → "This trip no longer exists."
- Later activities never move automatically.

---

## Flow D: Share and companion view

The share link never changes and always shows the latest plan. No live updates: companions reload. REQ-4.2, 1.7.

```mermaid
flowchart TD
classDef screen fill:#FFE86D,stroke:#CBB333,color:#574900
classDef decision fill:#9CE6FF,stroke:#4FB1D3,color:#1C4657
classDef terminator fill:#B3E65F,stroke:#84AC43,color:#2F440B
classDef system fill:#DDDDD8,stroke:#A8A8A0,color:#434339
start(["Owner opens the Share tab"]):::terminator
s11["S11 Share tab<br/>share link, This link always shows the latest plan,<br/>warning not to share the owner link"]:::screen
copied["Link copied"]:::system
sup{"Browser has a share function?"}:::decision
menu["Device share menu opens, e.g. WhatsApp"]:::system
hidden["Share via is not shown, Copy link only"]:::system
send["Owner sends the link to the group,<br/>outside the app"]:::system
comp(["Companion opens the share link"]):::terminator
valid{"Link valid and trip exists?"}:::decision
s13["S13 Trip not found"]:::screen
cv["View only: banner, Today and Trip tabs<br/>S4 overview and S5 days with weather,<br/>no Plan B, Edit, Share or Settings"]:::screen
chg(["Owner edits the trip or accepts a Plan B"]):::terminator
reload{"Companion reloads the page?"}:::decision
latest["Sees the latest plan"]:::system
old["Still sees the version loaded earlier"]:::system
start --> s11
s11 -->|Copy link| copied
s11 -->|Share via| sup
sup -->|yes, mostly phones| menu
sup -->|no, many laptop browsers| hidden
hidden --> copied
s11 -->|View as companion| cv
copied --> send
menu --> send
send --> comp
comp --> valid
valid -->|no| s13
valid -->|yes| cv
chg --> reload
reload -->|yes| latest
reload -->|no| old
latest --> cv
```

**Edge cases**
- Share link opened after the trip was deleted → S13.
- Owner link shared by mistake → anyone with it can edit or delete the trip; the Share tab warns against it. PIN protection is Later.
- Free slot on a day → companions see it without the "Edit trip" button.
- After a Plan B the owner sees "Plan updated. Your group sees it when they reload the link." No need to share again.

---

## Flow E: Manage the trip

Owner link only. REQ-1.6, 4.4, 4.5.

```mermaid
flowchart TD
classDef screen fill:#FFE86D,stroke:#CBB333,color:#574900
classDef decision fill:#9CE6FF,stroke:#4FB1D3,color:#1C4657
classDef terminator fill:#B3E65F,stroke:#84AC43,color:#2F440B
classDef system fill:#DDDDD8,stroke:#A8A8A0,color:#434339
classDef dialog fill:#FFB575,stroke:#CA7933,color:#542700
edit(["Owner taps Edit trip on S4 or on a free slot"]):::terminator
s9["S9 Edit trip<br/>same form as S2, no text box"]:::screen
nochg["Nothing changes, back to S4"]:::system
v{"Mandatory fields valid?"}:::decision
hl["Fields highlighted, nothing saved"]:::system
short{"Dates shortened and activities<br/>on removed days?"}:::decision
d3["D3 X activities on removed days<br/>will be deleted. Continue?"]:::dialog
gone{"New deletion date already passed?"}:::decision
d4["D4 Deletion date has passed.<br/>Save anyway?"]:::dialog
dest{"Destination changed?"}:::decision
note["Note: activity places may no longer match"]:::system
saved["Saved, deletion date recalculated,<br/>share link shows the update"]:::system
back(["Back on S4"]):::terminator
sett(["Owner opens the Settings tab"]):::terminator
s10["S10 Settings tab<br/>auto-deletion switch, deletion date,<br/>privacy link, Delete trip"]:::screen
upd["Deletion date updates:<br/>end + 30 days or end + 3 months"]:::system
s12["S12 Privacy"]:::screen
d5["D5 Delete this trip?<br/>This can't be undone"]:::dialog
ok{"Deletion worked?"}:::decision
fail["Something went wrong.<br/>Your trip was not deleted. Try again"]:::system
s14["S14 Your trip was deleted<br/>Start a new trip"]:::screen
after(["Owner and share links now show S13"]):::terminator
job(["Nightly job: deletion date passed"]):::terminator
wipe["Trip, activities, both links<br/>and Plan B history deleted"]:::system
edit --> s9
s9 -->|Cancel| nochg
s9 -->|Save trip| v
v -->|no| hl
hl --> s9
v -->|yes| short
short -->|yes| d3
d3 -->|Cancel| s9
d3 -->|Continue| gone
short -->|no| gone
gone -->|yes| d4
d4 -->|Cancel| s9
d4 -->|Save anyway| dest
gone -->|no| dest
dest -->|yes| note
note --> saved
dest -->|no| saved
saved --> back
sett --> s10
s10 -->|switch auto-deletion| upd
upd --> s10
s10 -->|What we store and why| s12
s10 -->|Delete trip| d5
d5 -->|Cancel| s10
d5 -->|Delete| ok
ok -->|no| fail
fail --> s10
ok -->|yes| s14
s14 --> after
job --> wipe
wipe --> after
```

**Edge cases**
- Two people edit on two devices → the last save wins.
- Activities marked "Plan B" can be edited like any other activity.
- Trip open in a browser when it is deleted → the next action shows "This trip was deleted".
- Nightly job missed a run → the next run deletes all overdue trips. Anonymous usage events (no trip content) may be kept.

---

## Screen paths

The browser paths of the screens (the API paths are in `CLAUDE.md` §4). These replace the shorter `/new`, `/t/[token]` and `/s/[token]` paths of the earlier technical handoff.

| Screen | Path | Who |
|---|---|---|
| Landing | `/` | Public |
| Create trip | `/trips/new` | Public |
| Trip (owner link); "Trip saved" dialog opens with `?saved=1` | `/trips/[token]` | Owner |
| Trip (share link) | `/shared/[token]` (task 14) | Companion |

The link the owner copies or emails never contains `?saved=1`.

---

## Change log

| Version | Date | Change |
|---|---|---|
| 1.0 | 15 Dec 2026 | First version: overview and flows A–E, matching the Miro board |
| 1.1 | 21 Dec 2026 | Screen paths listed (`/trips/...`, `/shared/...`) |
