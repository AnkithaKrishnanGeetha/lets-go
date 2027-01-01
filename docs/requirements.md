# Let's Go? – MVP Requirements

Version 1.32 · 1 January 2027 (see change log at the end)
Input: `LetsGo_MVP_Backlog.docx` ("Now" items)
Scope: **what** must be built. Technical design (`design.md`) and implementation steps (`tasks.md`) are separate documents.

---

## 0. Context

**Product:** Let's Go? is a mobile-first web app that helps leisure travellers adapt their plans when something changes during a trip ("Plan B").

**MVP goal:** one complete, working flow: create trip → view trip → trigger Plan B → accept an option → share the plan. No accounts.

**Success metric:** 50 real trips with at least one accepted Plan B in the first month.

### Glossary

| Term | Meaning |
|---|---|
| Trip | Destination, start date, end date, group, transport, days, deletion settings |
| Day | One calendar date within the trip, with 0–n activities |
| Activity | Day, time (optional), name, place (optional, with the provider's place ID when matched), type (`indoor` / `outdoor` / `unknown`), Plan B marker |
| Group | Number of adults and the age of each child |
| Transport | `walking_public_transport` (default) or `car` |
| Disruption | `rain`, `tired`, `bored`, `sick`, `traffic`, or free text |
| Option | A real place suggested as Plan B, with category, travel time, opening hours, weather and a "suitable for" hint |
| Plan B session | One Plan B request, including its refreshes, until an option is chosen or the user leaves |
| Owner link | Trip link with full access (view, edit, Plan B, share, delete) |
| Share link | Trip link with read-only access |
| Free slot | A time on a day whose activity was moved to another day by Plan B (REQ-2.6) |
| Create trip screen | One screen with a text box and the trip form; text can fill the form (REQ-1.2, 1.3) |
| Tab bar | Navigation on trip pages: Today, Trip, Share, Settings (owner); Today, Trip (companion) (REQ-1.7) |
| Plan B sheet | The panel opened by "Change of plan?" with the reason buttons and the free-text field (REQ-2.1, 2.2) |
| Dialog | A pop-up box in the middle of the screen; the page behind is dimmed until a button is chosen |
| Toast | A short message near the bottom of the screen that disappears by itself after a few seconds; may carry one button |

### Global constraints

- **C-G1:** Mobile-first, responsive web app. Must work on current Chrome, Safari and Firefox, on phones and laptops.
- **C-G2:** No login or accounts. Access only through owner and share links.
- **C-G3:** UI language is English.
- **C-G4:** One destination (city or area) per trip. Trips last 1–14 days.
- **C-G5:** All times use the destination's local time zone.
- **C-G6:** Places come only from a places data provider (e.g. Google Places). The AI must never invent places, opening hours or travel times. **The AI selects and explains; code verifies.**
- **C-G7:** Weather comes from Open-Meteo (hourly forecast).
- **C-G8:** Personal data is limited to trip content. No names, email addresses or phone numbers are collected.
- **C-G9:** Keep the architecture simple: UI → API → Plan B engine module → data providers. The UI never calls the AI or external APIs directly.
- **C-G10:** Every Plan B request, refresh and accepted option is logged as an anonymous event (no trip content), with a request ID and option IDs, to measure the success metric.
- **C-G11:** Touch targets are at least 44 px. Every action shows a loading state and a clear error message on failure.

### Out of scope for the MVP

Accounts and login · traveller profiles · guided itinerary creation · fixed commitments · recommendation rationale beyond the short "suitable for" hint · navigation handover · recommendation feedback (including "Not now" / "Not for us" on options) · clarifying question after free text · cost level on options · interests and pace · travel times and opening hours per activity in the daily view · highlighting recent changes for companions · ideas for a future day (plan-ahead mode) · undo · nearby places explorer · home weather · local events · PIN / link renewal · proactive alerts · native app · payments · languages other than English.

---

## E1: Trip Setup

### REQ-1.1 Landing page

**User story:** As a traveller, I want to understand quickly what the app does, so that I can decide to start a trip.

**Acceptance criteria**
- **Given** I open the app URL **when** the page loads **then** I see the umbrella line *"Your always-on travel companion"*, the headline **"Plans change. Your day doesn't have to."**, a 3-step "how it works" and one button: **"Start a trip"** with the note **"No account needed. Your trip is deleted at the latest 3 months after it ends."** below it.
- **Given** I read "how it works" **when** the page loads **then** the 3 steps are: **1. Add your trip** (paste your plan or fill in a short form), **2. Follow your day** (your plan and the hourly weather in one place), **3. Plans change?** (get your Plan B in under a minute).
- **Given** I'm on the landing page **when** I tap "Start a trip" **then** I go to the Create trip screen (REQ-1.2).
- **Given** I'm on any page **when** I look at the footer **then** I see a "Privacy" link (REQ-4.3) and a "System" link (REQ-5.2).

**Constraints**
- Static content; loads in under 2 seconds on a mobile connection.

**Edge cases**
- JavaScript disabled → a `<noscript>` message: "Please enable JavaScript to use Let's Go?".

**Risks & assumptions**
- Landing texts agreed on 14 Dec 2026 (see product brief, "Positioning"); final polish by the product owner.
- The landing page promises only what the MVP does; no future features are advertised.

---

### REQ-1.2 Create trip screen

**User story:** As a traveller, I want to create my trip on one screen, either by pasting or writing my plan or by filling in a short form, without first choosing a method.

**Acceptance criteria**
- **Given** I open the Create trip screen **when** it loads **then** I see, on one screen: a text box "Paste or write your plan" with a character counter and a button that fills the form from the text (**label open: "Use my plan" or "Let's go!"**, see Q1), followed by the trip form (REQ-1.4) and the **"Save trip"** button.
- **Given** the text box is empty **when** the screen loads **then** it shows a faded sample plan as placeholder text (e.g. "Heidelberg, 14–16 June. 2 adults, kids 5 and 8. Sat 10:00 castle, 14:00 boat tour…"), which disappears as soon as I type or paste.
- **Given** I paste text into the text box **when** the paste completes **then** the form is filled from the text automatically (REQ-1.3).
- **Given** I type text into the text box **when** I tap the fill button (label open, Q1) **then** the form is filled from the text (REQ-1.3).
- **Given** I don't want to use text **when** I fill in the form directly **then** I can save the trip without using the text box.
- **Given** all mandatory fields are valid **when** I tap "Save trip" **then** the trip is saved, the deletion settings are applied (REQ-4.4), links are created (REQ-4.1) and I go to the trip overview (REQ-1.5).

**Constraints**
- Text length: 0–5,000 characters; a character counter is shown.
- The placeholder sample is never sent or saved.
- On phones, the text box comes first and the form below it; on larger screens they may sit side by side.
- The fill button is disabled when the text box is empty.

**Edge cases**
- Text longer than 5,000 characters → input stops at the limit and the counter shows it.
- Paste and button tapped quickly after each other → only one fill request is sent.

**Risks & assumptions**
- Users may skip the text and use only the form; both paths must lead to the same saved trip.

---

### REQ-1.3 Fill the form from text

**User story:** As a traveller with an existing plan, I want my pasted or written text to fill the form for me, so that I only have to check and correct it.

**Acceptance criteria**
- **Given** a fill is triggered (REQ-1.2) **when** it runs **then** I see a loading state ("Reading your plan…") and the system extracts destination, dates, group, transport and activities from the text.
- **Given** extraction finishes **when** form fields are **empty** **then** they are filled from the text and marked "From your text".
- **Given** I already entered or changed a field myself **when** the text gives a different value **then** my value is kept and a note asks: "Your text says [value]. Use that?" with "Use it" and "Keep mine".
- **Given** a mandatory field (destination, dates, group) is missing or unclear after extraction **when** the form is shown **then** that field is highlighted so I can fill it in.
- **Given** transport isn't mentioned **when** extraction finishes **then** transport is set to `walking_public_transport` (if the field is still empty).
- **Given** activities are found **when** the form is filled **then** they appear in the activity list per day (time, name, place) and I can edit or delete them, or add new ones.
- **Given** an activity's place can't be matched to a real place **when** it's shown **then** it keeps its name and is marked "Location unknown".
- **Given** extraction takes longer than 30 seconds or fails **when** I'm waiting **then** I see "We couldn't read your plan. Please fill in the form." with "Try again"; the form stays usable.

**Constraints**
- The text is sent to the AI provider only for extraction. It isn't stored until the trip is saved.
- Extraction returns structured data matching the Trip and Activity fields in the glossary.
- Each activity gets a type (`indoor` / `outdoor` / `unknown`), set automatically from its name and place category. Matched activities keep the provider's place ID.
- Filling never saves the trip; only "Save trip" does.

**Edge cases**
- Text with no travel content (e.g. a recipe) → "We couldn't find a trip in this text. Please fill in the form."
- Dates in the past → allowed, with the warning "These dates are in the past".
- Trip longer than 14 days → the user is asked to shorten the dates.
- Several destinations → the first is used, with the note "Let's Go? supports one destination per trip for now".
- Activity with no time → listed as "Anytime" at the end of the day.
- Two activities at the same time → both kept.
- Filling a second time after editing the text → only empty fields are filled; changed values trigger the "Use that?" note.

**Risks & assumptions**
- Extraction quality varies with messy text. The user always checks the form before saving.
- Automatic indoor/outdoor classification may be wrong; `unknown` is used when unsure.

---

### REQ-1.4 Trip form and saving

**User story:** As a traveller, I want a short form with clear rules, so that my trip is complete and correct when I save it.

**Acceptance criteria**
- **Given** I'm on the Create trip screen **when** I look at the form **then** I see:
  - **Mandatory:** destination, start date, end date, number of adults, children's ages
  - **Optional:** transport (default `walking_public_transport`) and activities
  - the unticked checkbox for automatic deletion (REQ-4.4)
- **Given** a mandatory field is empty or invalid **when** I tap "Save trip" **then** the field is highlighted with a clear message, and nothing is saved.
- **Given** I don't choose transport **when** the trip is saved **then** transport is `walking_public_transport`.
- **Given** I add an activity **when** I enter day, time (optional), name and place (optional) **then** it appears in the list and I can remove it.
- **Given** all mandatory fields are valid **when** I tap "Save trip" **then** the trip is saved, the deletion settings are applied (REQ-4.4), links are created (REQ-4.1) and I go to the trip overview (REQ-1.5).
- **Given** I add no activities **when** the trip is saved **then** all days are empty, and Plan B still works (REQ-2.3: "Ideas for now").

**Constraints**
- Destination input uses autocomplete from the places provider. A short note under the field says that the text you type is sent to Google to find places (REQ-4.3).
- Group: 1–10 people in total, at least 1 adult; children's ages 0–17.
- Dates: end date on or after start date; maximum 14 days. The start date may be in the past, but not more than 14 days before today (the trip may already be running); a start date in the past shows the non-blocking warning "These dates are in the past".
- Transport options: "Walking and public transport" (default) or "Car".
- The same form and validation are reused for editing (REQ-1.6), without the text box in the MVP.

**Edge cases**
- End date before start date → error "End date must be after start date".
- Trip longer than 14 days → error "Trips can be up to 14 days".
- Start date more than 14 days before today → error "The start date can't be more than 14 days in the past".
- Destination not selected from the list → "Please choose a destination from the list".

**Risks & assumptions**
- None beyond the global constraints.

---

### REQ-1.5 Trip overview

**User story:** As a traveller, I want to see my whole trip at a glance, so that I know what's planned each day.

**Acceptance criteria**
- **Given** I open my trip **when** the overview loads **then** I see destination, dates, group, transport, the deletion date (REQ-4.4) and one card per day with the number of planned activities (for example "3 activities planned").
- **Given** a day has no activities **when** it's shown **then** the card says "No plans yet".
- **Given** I tap a day card **when** it opens **then** I go to the daily view for that day (REQ-3.1).
- **Given** today is within the trip dates **when** the overview loads **then** today's card is highlighted.
- **Given** I'm on the owner link **when** the overview loads **then** I see the buttons "Edit trip" (REQ-1.6; only while the trip hasn't ended) and, when today is within the trip dates, **"Open today"** (opens today's daily view). Sharing and deleting are on the Share and Settings tabs (REQ-1.7).

**Constraints**
- A separate view from the daily view.
- The share link uses the same layout, without the "Edit trip" button and without the Share and Settings tabs.
- The overview is the **Trip** tab (REQ-1.7).

**Edge cases**
- A 14-day trip → all days are shown in a scrollable list.

**Risks & assumptions**
- None.

---

### REQ-1.6 Edit trip

**User story:** As a traveller, I want to edit my trip before and during the trip, so that it stays correct when details change.

**Acceptance criteria**
- **Given** I'm on the owner link **when** I tap "Edit trip" **then** I can change destination, dates, number of adults, children's ages, transport and activities (add, edit, delete).
- **Given** I change something **when** I tap "Save trip" **then** the changes are saved, and the overview, daily views and share link show the updated trip.
- **Given** a mandatory field is empty or invalid **when** I tap "Save trip" **then** the field is highlighted, and nothing is saved.
- **Given** I shorten the dates and days with activities would be removed **when** I tap "Save trip" **then** I see "X activities on removed days will be deleted. Continue?" with "Continue" and "Cancel" (for one: "1 activity on removed days will be deleted. Continue?").
- **Given** I change the destination **when** I tap "Save trip" **then** before saving I see the note "Activity places may no longer match the new destination. Please check your activities." with "Continue" and "Cancel"; the activities are kept. When days with activities would also be removed, one dialog shows both texts (the removed-days question first). "Cancel" returns to the form with everything kept.
- **Given** the changes are saved **when** I'm back on the trip overview **then** I see the short message "Trip saved".
- **Given** I change the end date **when** the trip is saved **then** the deletion date is recalculated (REQ-4.4).
- **Given** I tap "Cancel" **when** editing **then** nothing changes, and I'm back on the trip overview.
- **Given** the trip has started **when** I edit it **then** the start date and the activities on days before today are shown but can't be changed, deleted or added to; today and later days can be edited as usual, and the end date can't be set before today. Destination, group and transport can still be changed.
- **Given** the trip has ended (today is after the end date) **when** I open the trip **then** "Edit trip" isn't offered; the trip can still be viewed, shared and deleted.
- **Given** the trip hasn't started **when** I edit it **then** the start date can't be set before today.

**Constraints**
- Owner link only.
- Reuses the form and validation from REQ-1.4 (without the text box in the MVP); the same limits apply, except that the rule "the start date can't be more than 14 days in the past" is replaced by the past-days rule above.
- The edit screen has no tab bar (REQ-1.7): "Cancel" and "Save trip" leave it.
- Activities on past days are shown as locked cards (day, time, name, place, "Past day, can't be changed"), without boxes or a "Remove" button; the day choice for the other activities starts today.
- The server checks the past-days rule too and refuses a change to past days; "today" is the device's date (same limit as follow-up F20).
- The automatic-deletion choice (Settings, REQ-4.4) and the accommodation aren't part of the edit; saving keeps them as they are.
- Saving keeps each activity's identity: an unchanged or changed activity stays the same activity, so a Plan B made today still replaces the right activity after an edit.

**Edge cases**
- Two people edit on two devices at the same time → the last save wins.
- The trip was changed elsewhere after the trip page was opened (a partner's Plan B, an edit on another device) → the edit screen loads the trip again when it opens and shows the form only with that copy, so those changes are kept; if loading fails, "We couldn't load your trip. Please try again." with "Try again" (C4 slice 3 review). A change made while the form is open is still overwritten by the save (last save wins; backlog B-55).
- The edit page of an ended trip is opened anyway (old tab, bookmark) → "This trip has ended and can't be edited" with a link back to the trip; a save refused by the server for that reason, or because a past activity was deleted, shows that refusal itself, not the general "We couldn't save your trip" (B-45).
- An edit deletes the activity a Plan B is replacing while Plan B is still looking for places → Plan B saves nothing and shows "Your plan changed while we were looking. Please try again."; "Try again" (also after "Show other options") reloads the plan first, until a reload succeeds, and asks again for the same activity only if it is still on today's plan, otherwise for the next upcoming one; leaving the day while the plan reloads cancels the search. A Plan B choice replaces exactly the activity its confirmation names, and only while that activity is unchanged and still on today's plan: if an edit moved, changed or deleted it (or the pop-up was left open overnight), nothing is saved and the traveller is asked to look for Plan B again (REQ-2.6, decision #46). An edit and a Plan B choice at the same moment take turns: neither fails, and a choice that waited for an edit that removed today from the trip is refused as outside the trip dates (REQ-2.1).

**Risks & assumptions**
- Activities marked "Plan B" can be edited like any other activity.

---

### REQ-1.7 Navigation

**User story:** As a traveller, I want to move quickly between today's plan, the whole trip, sharing and settings, so that I find what I need while I'm out.

**Acceptance criteria**
- **Given** I open a trip page with the owner link **when** it loads **then** I see a tab bar with **Today**, **Trip**, **Share** and **Settings**; the current tab is highlighted.
- **Given** I open a trip page with the share link **when** it loads **then** the tab bar shows only **Today** and **Trip**.
- **Given** today is within the trip dates **when** I tap **Today** **then** today's daily view opens (REQ-3.1).
- **Given** today is outside the trip dates **when** the page loads **then** **Today** is greyed out and can't be used; days are opened from the Trip tab.
- **Given** I tap **Trip** **when** the tab opens **then** I see the trip overview (REQ-1.5).
- **Given** I tap **Share** **when** the tab opens **then** I see the Share tab (REQ-4.2).
- **Given** I tap **Settings** **when** the tab opens **then** I see the automatic-deletion switch with the deletion date (REQ-4.4), a link to the privacy notice (REQ-4.3) and "Delete trip" (REQ-4.5).
- **Given** I'm on the landing page, the Create trip screen, the Edit trip screen or the privacy page **when** it loads **then** there is no tab bar.

**Constraints**
- Owner link: 4 tabs; share link: 2 tabs. The backend still enforces owner vs share access.
- On phones the tab bar sits at the bottom of the screen. On laptops its position (bottom or top) and the look are still open.
- Touch targets at least 44 px (C-G11).

**Edge cases**
- Greyed-out Today → a short hint explains why, e.g. "Your trip starts on 13 June" or "Your trip has ended".

**Risks & assumptions**
- Plan B works on trip days only. Outside the trip dates the "Change of plan?" button on the daily view is disabled, with a short message (REQ-2.1, REQ-3.1).
- "Today" is the device's local date, not the destination's. A traveller planning from another time zone can see Today enabled or greyed out one day early or late. Accepted for the MVP (decision 33; follow-up for a destination time zone).

---

## E2: Plan B Engine

### REQ-2.1 Quick disruption input

**User story:** As a traveller whose plan just broke, I want to start a Plan B in one or two taps.

**Acceptance criteria**
- **Given** I'm in today's daily view on the owner link **when** the view loads **then** I see a **"Change of plan?"** button that stays visible at the bottom of the screen. A Plan B is always for now, so the button works on today's page only (REQ-3.1).
- **Given** I tap "Change of plan?" **when** the Plan B sheet opens **then** I see buttons for **Rain, Tired, Bored, Sick and Traffic**, the free-text field (REQ-2.2) and the affected activity ("Next up: [activity], [time]").
- **Given** the Plan B sheet is open **when** I tap a reason button **then** Plan B starts immediately (no extra button), and the request uses: the current time, my location, the trip (group, transport), the selected disruption and the **affected activity** (the next upcoming activity today, if any).
- **Given** an outdoor activity today is flagged "Rain likely" (REQ-3.2) **when** I tap **"Plan B for rain"** on it **then** a Rain Plan B starts directly for that activity, with no reason step and no location step; the pop-up opens with the waiting state and then the results. The device location is used only if the browser already allows it, otherwise the trip destination; a location that is denied or unavailable falls back to the trip destination.
- **Given** the browser already allows location **when** I tap a reason **then** Plan B starts at once with the device location (no location step).
- **Given** I tap a button **when** location permission is granted **then** the device location is used.
- **Given** location permission is denied or unavailable **when** Plan B starts **then** I'm asked to enter a place (with autocomplete). If I skip this, the trip destination is used.

**Constraints**
- "Change of plan?", the sheet and "Plan B for rain" are shown on the owner link only.
- The sheet is a centred pop-up in the app's dark style. The five reasons sit in two rows (three, then two), each with an icon and a word; the free-text field has a round send button (decision 41).
- From the daily view a Plan B takes two taps (open, reason) when location is already allowed, three (open, reason, location choice) when it is not; from a "Rain likely" activity, one tap.

**Edge cases**
- Plan B used outside the trip dates → not available. The "Change of plan?" button is disabled with a short message such as "Plan B works on your trip days (14–17 June). To change your dates, edit your trip." The server refuses a Plan B request for a day that is not a trip day (error `outside_trip_dates`).
- Plan B tapped twice quickly → only one request is sent.

**Risks & assumptions**
- The meaning of each disruption is defined in REQ-2.3.

---

### REQ-2.2 Free-text input

**User story:** As a traveller, I want to describe an unusual situation in my own words.

**Acceptance criteria**
- **Given** I'm in the Plan B sheet **when** I type text (1–300 characters) and tap "Find Plan B" **then** Plan B starts with my text as the disruption.
- **Given** I typed text first **when** I then tap a reason button **then** Plan B starts immediately with both the reason and my text.
- **Given** the text is empty **when** I tap "Find Plan B" **then** nothing is sent, and I see "Choose a reason or describe what happened".

**Constraints**
- Maximum 300 characters.

**Edge cases**
- Text unrelated to travel → treated as `bored` (general alternatives).

**Risks & assumptions**
- None.

---

### REQ-2.3 Alternative recommendations

**User story:** As a traveller, I want 2–3 practical alternatives quickly, so that I can continue my day.

**Acceptance criteria**
- **Given** Plan B has started **when** I'm waiting **then** I see progress text (e.g. "Checking what's open nearby…").
- **Given** Plan B has started **when** results are ready **then** I see 2–3 option cards, each with: name, category, travel time, opening hours today, weather now, a one-line "suitable for" hint, check badges for the checks it passed (**Open**, **Reachable**, **Fits your group**, **Before [time]**: the next planned activity, or 22:00) and a **"Choose this"** button.
- **Given** options are shown **when** I look below the cards **then** I see "Show other options" (REQ-2.5), **"Change reason"** (back to the Plan B sheet) and **"Change location"** (opens the location step of REQ-2.1).
- **Given** there is an affected activity **when** options are shown **then** the heading says "Instead of: [activity name]".
- **Given** the trip's transport is "Walking and public transport" **when** option cards and the result screen show travel times **then** the times are walking times, the card reads e.g. "12 min walk" ("12 min drive" for Car), and a short note explains that public transport is not included yet.
- **Given** an option is the same place (same place ID) as an activity already in the trip **when** it's shown **then** it is **not** removed, and the card shows "Already planned: [day] at [time]" (or "Already planned today at [time]" for a later activity today, "You were here today at [time]" for an activity today whose time has already passed, or "You were here on [day]" for a past day).
- **Given** the day is empty or no activity is affected **when** options are shown **then** the heading says "Ideas for now".
- **Later release:** **Given** 90% of requests **when** measured **then** results appear within 60 seconds. Not an MVP criterion (decision log #38): in the MVP the screen shows the progress text while waiting, and only the time limits of the places, routes and weather providers apply.
- **Given** fewer than 2 valid options remain after validation **when** results are shown **then** I see the valid ones, the message "Only a few options fit right now" and the refresh button.
- **Given** the reason is Bored, Traffic or free text only **when** candidate places are searched **then** historical places, tourist attractions and parks are searched as well as indoor places, and each place gets the category it is known by (e.g. `historical`, `attraction`, `park`), so a traveller who is tired of indoor places can choose a walk, a sight or a park.
- **Given** no valid option remains **when** results are shown **then** I see "No suitable places found nearby", with the buttons **"Change reason"** and **"Change location"**.

**Disruption rules** (current version, may be revised after testing)

| Disruption | Preferred place categories | Max. travel time |
|---|---|---|
| Rain | Indoor: museum, cinema, café, indoor play area, aquarium, shopping centre | 30 min |
| Tired | Calm, low effort: café, cinema, spa, park (only if no rain) | 15 min |
| Sick | Quiet and close, only these: pharmacy, hospital (emergency), café, or a suggestion to return to the accommodation | 15 min |
| Bored | A category different from the affected or last activity, e.g. a historical place, tourist attraction, museum or park | 30 min |
| Traffic | Places near the current location instead of the original destination, e.g. café, park, historical place or tourist attraction | 20 min |
| Free text only | Chosen by the AI from the text, using the categories above | 30 min |

**Constraints**
- Candidate places are fetched from the places provider within the travel-time limit for the trip's transport. **MVP:** for "Walking and public transport" the travel time is the **walking time** (public-transport routes come later); for "Car" it is the driving time (decision log #23).
- The AI selects 2–3 options **only from the candidate list** and writes the "suitable for" hint. It must not add places that aren't in the list.
- Weather for the cards comes from Open-Meteo (REQ-3.2).
- Places and weather are fetched in parallel; one AI call per request.
- Every option gets a unique ID.
- Check badges show only results of the code checks in REQ-2.4. An option with unknown opening hours shows the warning from REQ-2.4 instead of the **Open** badge.
- Medical places (hospital, doctor, dentist and similar) get the category `clinic` and are offered for **Sick only**, never for other reasons; Sick offers only pharmacy, clinic and café (decision log #28). The one-line hint shows "open 24 hours" for a place open from 00:00 to 00:00.

**Edge cases**
- Places API or AI fails → error "Something went wrong. Try again" with a "Try again" button.
- No internet connection → "You're offline. Plan B needs an internet connection."
- **Later release:** request exceeds 60 seconds → it's cancelled, with an error and "Try again" (decision log #38). In the MVP a request ends when a provider gives up; the error is then "Something went wrong. Try again" with a "Try again" button (first edge case above).

**Risks & assumptions**
- Suggestion quality depends on place data.
- "Kid-friendly" is derived from the place category; there's no separate data source.

---

### REQ-2.4 Recommendation validation

**User story:** As a traveller, I want only options that actually work, so that I can trust the app.

**Acceptance criteria**
- **Given** candidate options **when** validation runs **then** an option is shown only if all of these checks pass:
  1. **Open:** open at arrival time and for at least 60 more minutes
  2. **Reachable:** travel time with the trip's transport is within the disruption's limit (REQ-2.3); in the MVP the travel time of "Walking and public transport" is the walking time (decision log #23)
  3. **Group fit:** if any child is in the group, adult-only categories (bar, nightclub, casino) are excluded
  4. **Time window:** arrival is possible before the next planned activity today, or before 22:00 if there is none
- **Given** an option fails any check **when** results are built **then** it's dropped and not shown.
- **Given** a place has an adult-only type (bar, night club, casino) besides its main type **when** its category is set **then** it counts as adult-only and is excluded for groups with children. **Exception:** if its main type is a café, coffee shop or restaurant, a side "bar" is tolerated (cafés often list one); a side night club or casino is not.
- **Given** opening hours are **unknown** for a place **when** it's validated **then** it's **still shown** (if the other checks pass), with the warning **"Opening hours unknown. Please check before you go."**

**Constraints**
- Checks are implemented **in code** as small, separate, unit-tested functions, not by the AI.
- The result of each check is logged per option, so validity can be measured (target: at least 85% of shown options valid in manual review).
- Opening hours come from the places provider's **date-specific current hours** (so holiday closures and special hours count), else from its weekly schedule. A place the provider reports as not operational (closed temporarily or for good) is never offered.
- Options with unknown opening hours are logged and reviewed separately from verified options.
- **MVP:** a place whose opening hours **and** category are both unknown is left out entirely, and so is a "generic area record": a place whose name is only the town or district name of its own address (decision log #25).

**Edge cases**
- Place closes in less than 60 minutes → dropped.
- Arrival would be after the next planned activity → dropped.
- Activity without a time → doesn't limit the time window.

**Risks & assumptions**
- Booked activities are not checked in the MVP (fixed commitments come in Next). The user is reminded in REQ-2.6.
- Places with unknown opening hours may turn out to be closed.

---

### REQ-2.5 Alternative refresh

**User story:** As a traveller, I want more options if none of the first ones fit.

**Acceptance criteria**
- **Given** options are shown **when** I tap "Show other options" **then** new options are generated that exclude every option already shown in this Plan B session.
- **Given** I've refreshed 3 times **when** I tap again **then** I see "That's all we found nearby. Try a different reason or location." with the buttons **"Change reason"** and **"Change location"**.
- **Given** no new valid options are found **when** I refresh **then** I see the same message.

**Constraints**
- The same rules and validation as REQ-2.3 and REQ-2.4.

**Edge cases**
- None beyond the above.

**Risks & assumptions**
- None.

---

### REQ-2.6 Plan update

**User story:** As a traveller, I want to accept an option and have my plan updated, so that my trip stays accurate.

**Acceptance criteria**
- **Given** options are shown **when** they appear **then** each set of options says what a choice would replace: "Instead of: [activity]", or "Ideas for now" when it would be added. This is the activity the server chose for that set, not a guess of the screen.
- **Given** options are shown **when** I tap "Choose this" on an option **then** I see a confirmation titled "Choose this place?" with the place name, what the choice does ("This replaces [activity] ([time], [place])." or "This is added to today's plan.") and "Please check any booked activities yourself", with "Confirm" and "Cancel". Confirm does exactly what the confirmation said.
- **Given** the plan changed after the options were shown (an edit moved, deleted or changed the activity the confirmation named, or the day changed) **when** I tap "Confirm" **then** nothing is saved and I see "Your plan changed while you were choosing. Please look for Plan B again."; the next search reloads the plan first.
- **Given** I confirm **when** the Plan B was for an affected activity **then** that activity is **replaced** by the option, at the current time. **All other activities stay unchanged.**
- **Given** I confirm **when** the day was empty or no activity was affected **then** the option is **added** as a new activity at the current time.
- **Given** the update is saved **when** I return to the daily view **then** the new activity is shown and marked "Plan B", and the share link shows the same change.
- **Given** I tap "Cancel" **when** confirming **then** nothing changes.
- **Given** the update is saved **when** I'm back on the daily view **then** I see a toast **"Plan updated. Your group sees it when they reload the link."** without a button. The toast disappears after a few seconds. The owner doesn't need to share again: the share link always shows the latest plan (REQ-4.2).
- **Given** the chosen option is already planned on another day or later today **when** I tap "Choose this" **then** the confirmation shows "[Place] is already planned on [day], [time]." with **"Move it to today"** (or "Move it earlier" for later today), **"Keep both"** and **"Cancel"**, plus the reminder "Please check any booked activities yourself".
- **Given** I tap "Move it to today" / "Move it earlier" **when** the update is saved **then** the option replaces today's affected activity (or is added), marked "Plan B", the original activity is removed from its day, and that time becomes a **free slot** (REQ-3.1). I see a toast "Moved from [day]. [Day] now has a free slot at [time]." with a link to that day.
- **Given** I tap "Keep both" **when** the update is saved **then** the option is added today as usual and the other day stays unchanged.
- **Given** the place was visited on an earlier day **when** I choose it **then** the normal confirmation is shown (no move).
- **Given** I already chose an option in this Plan B session **when** I choose another option shown in this session (an earlier set of options, or the ones from "Show other options") **then** the activity from my previous choice is **changed** to the new option at the current time, still marked "Plan B". It is not added a second time. The activity that was replaced at my first choice is not restored (undo comes in Later). I see the same toast.

**Constraints**
- The accepted option ID is logged (success metric).
- The new activity's type is set from the place category.

**Edge cases**
- Trip deleted in the meantime → "This trip no longer exists."
- The update is saved but the day cannot be reloaded (network gone right after Confirm) → the toast says "Plan updated. Reload the page to see it." instead.
- Choosing the option that is already chosen changes nothing, as long as its activity still holds that choice. If an edit changed or deleted that activity, the confirmation no longer matches the plan: nothing is saved and the traveller is asked to look for Plan B again (decision #46).
- A Plan B session is the first options and every "Show other options" that followed from them. The session continues when the pop-up is closed and reopened with "Change of plan?" (also after a choice), until "Change reason", "Change location" or a page reload; a new session then starts, and if it affects the activity of the earlier choice, that activity is replaced as usual.
- Choosing in an old tab whose confirmation names an activity that was changed meanwhile (for example replaced by a newer Plan B choice in another tab) saves nothing: "Your plan changed while you were choosing. Please look for Plan B again." The newer change stays (decision #46).

**Risks & assumptions**
- Later activities are not moved automatically in the MVP.
- Undo comes in Later.

---

## E3: My Day & Weather

### REQ-3.1 Daily itinerary view

**User story:** As a traveller, I want to see a day's plan and start a Plan B from there.

**Acceptance criteria**
- **Given** I open a day **when** the view loads **then** I see the date, activities in time order ("Anytime" activities last), the weather (REQ-3.2) and, on the owner link, the **"Change of plan?"** button (REQ-2.1): enabled on today's page, disabled on a later day, not shown on a past day (criteria below).
- **Given** the day has no activities **when** the view loads **then** I see "No plans yet. Need ideas?" with the "Change of plan?" button (as for any day: enabled only on today's page).
- **Given** today (device date) is not one of the trip days **when** a day of the trip that is not in the past loads **then** the "Change of plan?" button is disabled and a short message says that Plan B works on the trip days and that the dates can be changed by editing the trip (REQ-2.1).
- **Given** the trip is under way **when** I open a later day of the trip **then** the "Change of plan?" button is disabled with "Plan B works on the day itself. To change this day's plans, edit your trip."
- **Given** I open a day before today (device date) **when** the view loads **then** there is no "Change of plan?" button (nothing can change on a past day), during and after the trip.
- **Given** today is within the trip dates **when** I tap the **Today** tab **then** today's daily view opens (REQ-1.7).
- **Given** the day shown is today **when** the view loads **then** a "Now [HH:MM]" marker (device time, updated every minute) sits between the activities before and after the current time; on other days there is no marker.
- **Given** an activity has the type `indoor` or `outdoor` **when** it's shown **then** I see an "Indoor" or "Outdoor" label; for `unknown` there is no label.
- **Given** I'm in a daily view **when** I tap the link to the previous or next day (labelled with its date, for example "Mon 21 December") **then** I go to that neighbouring day within the trip.
- **Given** a day has a free slot (an activity was moved by Plan B, REQ-2.6) **when** the view loads **then** I see "Free slot (moved to [day])" at that time with the hint "Add something by editing your trip, or use Plan B on the day." and, on the owner link, an **"Edit trip"** button. The share link shows the free slot without the button.

**Constraints**
- A separate view from the trip overview.
- Opening hours, travel time to the next activity, place photos, "Undo last change" and the "Free slot" display (the criterion above) on the daily view are planned for later releases, with Plan B moving activities (REQ-2.6) (decision log #34).

**Edge cases**
- Activity with "Location unknown" → shown without travel information.
- First or last day → the link to the previous or next day is hidden.

**Risks & assumptions**
- None.

---

### REQ-3.2 Hourly weather forecast

**User story:** As a traveller, I want to see the hourly weather and which activities it affects.

**Acceptance criteria**
- **Given** I open a daily view for a date within the next 7 days **when** it loads **then** I see an hourly forecast from 07:00 to 22:00 (temperature, precipitation probability, weather icon).
- **Given** an `outdoor` activity falls in an hour with a precipitation probability of 50% or more **when** it's shown **then** it's flagged "Rain likely". On the owner link, on today's activities, the flag is the **"Plan B for rain"** button (REQ-2.1); the share link keeps the static "Rain likely".
- **Given** the date is more than 7 days ahead **when** the view loads **then** I see "Forecast available closer to the date".
- **Given** the date is in the past **when** the view loads **then** no forecast is shown.

**Constraints**
- Source: Open-Meteo, using the destination's coordinates.
- Weather is cached per destination for 30 minutes.
- Activities of type `unknown` or `indoor` are never flagged.

**Edge cases**
- Weather API fails → the view works without weather and shows "Weather unavailable".

**Risks & assumptions**
- A city-level forecast may not match each exact activity location.

---

## E4: Share & Privacy

### REQ-4.1 Private trip link

**User story:** As a traveller, I want to use and return to my trip without an account.

**Acceptance criteria**
- **Given** a trip is saved **when** saving completes **then** an owner link with a random, unguessable token is created, and I see it in a **"Trip saved"** dialog over the trip overview, with a "Copy link" button, an **"Email it to me"** button, the message "Save this link. It's the only way back to your trip." and a "Go to my trip" button.
- **Given** I tap "Email it to me" **when** my device has an email app **then** a new email opens in my own email app with the subject "My Let's Go? trip" and the owner link in the text; I add my address and send it myself.
- **Given** I open the owner link **when** the trip exists **then** I get full access (view, edit, Plan B, share, delete).
- **Given** an invalid or deleted token **when** it's opened **then** I see "This trip doesn't exist or was deleted" and a link to the landing page.

**Constraints**
- Token: at least 128 bits, cryptographically random.
- Only a hash of the token is stored.
- Trip pages set `Referrer-Policy: no-referrer` and `noindex`.
- "Email it to me" is a standard email link (`mailto:`): Let's Go? sends no email and never sees or stores an email address (C-G8).

**Edge cases**
- Link lost → the trip can't be recovered; this is stated clearly when the link is shown.
- No email app set up (e.g. webmail only in the browser) → "Email it to me" may do nothing; "Copy link" stays next to it as the fallback.

**Risks & assumptions**
- Anyone with the owner link has full access. PIN protection comes in Later.

---

### REQ-4.2 Read-only sharing

**User story:** As a traveller, I want to share my plan with companions without letting them change it.

**Acceptance criteria**
- **Given** I'm on the owner link **when** I open the **Share** tab **then** I see a separate share link with **"Copy link"**, **"Share via…"** (opens the device's share menu, e.g. WhatsApp), **"View as companion"** (opens the share link), the line **"This link always shows the latest plan."** and a note not to share my own owner link.
- **Given** someone opens the share link **when** the trip exists **then** they see a **"View only"** banner, the trip overview, daily views and weather, and a tab bar with only Today and Trip (REQ-1.7), but no Plan B, edit, share or delete actions.
- **Given** the owner changes the trip or accepts a Plan B **when** a companion reloads the share link **then** they see the updated plan.

**Constraints**
- A separate token, with the same security rules as REQ-4.1. The share token is derived from the owner token with a server secret (decision 29), so the owner can see the share link again while only its hash is stored.
- "Share via…" uses the browser's share function where it exists; where it doesn't (e.g. many laptop browsers), only "Copy link" is shown.

**Edge cases**
- Share link opened after deletion → the same message as REQ-4.1.

**Risks & assumptions**
- No live updates; companions reload the page.

---

### REQ-4.3 Privacy notice

**User story:** As a traveller, I want to know what happens with my data, so that I can trust the app.

**Acceptance criteria**
- **Given** I'm on any page **when** I tap "Privacy" in the footer **then** I see:
  - what data is processed (trip details, and location when Plan B is used)
  - which external services process it (AI provider, places provider, weather provider) **and exactly what is sent to each**: for example, to Google (places and routes) your current location or the trip destination, the type of places searched for, and the destination text you type; to the weather provider the location; to the AI provider (when it is added) only the group's composition, the disruption and candidate places, never names or contact details
  - how long data is kept: **until the user deletes it, at the latest 3 months after the trip ends**, or 30 days after the trip ends if automatic deletion is switched on
  - how to delete a trip (REQ-4.5)
- **Given** I use Plan B for the first time **when** location access is requested **then** a short sentence explains why it's needed **and that the location is sent to Google (places and routes) and the weather provider**.
- **Given** any feature sends data to an outside service **when** it is built **then** the user is told at that point, in plain language, what is sent and to whom, and the privacy notice lists it. A new outside data flow is not added without updating this requirement.

**Constraints**
- Plain language. The final legal wording is reviewed before launch.

**Edge cases**
- None.

**Risks & assumptions**
- This is not legal advice; GDPR compliance needs a review before launch.

---

### REQ-4.4 Data retention and automatic deletion (opt-in)

**User story:** As a traveller, I want to choose automatic deletion of my trip data, and I want my data never to be kept longer than necessary.

**Acceptance criteria**
- **Given** I create a trip **when** I look at the trip form on the Create trip screen (REQ-1.4) **then** I see an **unticked** checkbox: "Delete my trip data automatically 30 days after my trip ends".
- **Given** the checkbox is ticked **when** I view the trip **then** I see "This trip will be deleted on [end date + 30 days]".
- **Given** the checkbox is not ticked **when** I view the trip **then** I see "This trip will be deleted on [end date + 3 months] unless you delete it earlier".
- **Given** I'm on the owner link **when** I open the **Settings** tab (REQ-1.7) **then** I can switch automatic deletion on or off at any time, and the shown deletion date updates.
- **Given** a trip's deletion date has passed **when** the daily deletion job runs **then** the trip, its activities, both links and its Plan B history are permanently deleted.
- **Given** I change the trip end date **when** the trip is saved **then** the deletion date is recalculated.

**Retention rules**

| Setting | Deletion date |
|---|---|
| Automatic deletion on | Trip end date + 30 days |
| Automatic deletion off (default) | Trip end date + 3 months (maximum retention) |
| Manual deletion (REQ-4.5) | Immediately |

**Constraints**
- The deletion job runs at least once a day and deletes all overdue trips, including ones missed by a failed earlier run.
- Anonymous usage events (no trip content) may be kept for metrics.

**Edge cases**
- A trip is open in a browser at the moment of deletion → the next action shows "This trip was deleted".
- The end date is changed to a date in the past → the deletion date may already have passed; the trip is deleted at the next job run, and the user sees a warning before saving.

**Risks & assumptions**
- None.

---

### REQ-4.5 Manual deletion

**User story:** As a traveller, I want to delete my trip data myself at any time.

**Acceptance criteria**
- **Given** I'm on the owner link **when** I tap "Delete trip" on the **Settings** tab **then** I see "This permanently deletes your trip for everyone with the link. This can't be undone." with "Delete" and "Cancel".
- **Given** I confirm **when** deletion completes **then** the trip, its activities, both links and its Plan B history are deleted, and I see "Your trip was deleted" with a link to the landing page.
- **Given** someone opens the owner or share link afterwards **when** the page loads **then** they see "This trip doesn't exist or was deleted".

**Constraints**
- Owner link only. Deletion is immediate and permanent.

**Edge cases**
- Deletion fails → "Something went wrong. Your trip was not deleted. Try again."

**Risks & assumptions**
- None.

---

## E5: Operations

### REQ-5.1 Health check

**User story:** As the app owner, I want to know when the live app or its database stops answering, so I can fix it before travellers notice.

**Acceptance criteria**
- **Given** the app and its database answer **when** `GET /api/v1/health` is called **then** the answer is 200 with `{"status":"ok","database":"ok"}`.
- **Given** the database fails or does not answer within 5 seconds **when** `GET /api/v1/health` is called **then** the answer is 503 with `{"status":"unavailable","database":"failed"}`.
- **Given** any answer **when** it is read **then** it holds nothing else: no trip data, tokens, error details or data from outside services, and it is never cached.
- **Given** the daily scheduled check (GitHub Actions) does not get a 200 with `"status":"ok"` from production **when** it runs **then** the run fails and GitHub emails the owner.

**Constraints**
- No token and no rate limit (`select 1` is cheaper than a rate-limit check; backlog B-41). No Google, weather or AI call.
- The reason for a failure (a short error code) goes only to the server log, never into the answer.
- The daily check runs on GitHub Actions, which the project already uses: no new outside service. It checks production only; preview is checked by hand (backlog B-42).

**Edge cases**
- Supabase project paused or restoring → 503 after at most about 5 seconds; the runbook (`docs/deploy.md`) says how to restore it.
- GitHub pauses scheduled workflows in a public repository after 60 days without repository activity and warns by email → re-enable the workflow in the Actions tab.

**Risks & assumptions**
- A scheduled run can start late (GitHub queues them), so an outage can go unnoticed for up to about a day.
- It is not yet confirmed that a daily `select 1` counts as activity that keeps the Supabase Free project from pausing (backlog B-42).

---

### REQ-5.2 System dashboard

**User story:** As the app owner, I want one page that shows how the live app is doing, so I can see at a glance whether it works and how much it is used.

**Acceptance criteria**
- **Given** I'm on any page **when** I tap "System" in the footer **then** the system dashboard `/system` opens.
- **Given** I open `/system` **when** the page loads **then** I see a field for the owner key and a "Show" button, nothing else (no tab bar).
- **Given** I enter the right owner key **when** I tap "Show" **then** I see:
  - the database status ("Database ok" or "Database unavailable") and its answer time in milliseconds
  - the number of migrations applied and the creation date of the latest (when its file was generated; "none" when none was applied)
  - the number of trips stored and how many are due for deletion within 7 days (deletion date up to today + 6, because a trip is deleted once its date has passed, REQ-4.4)
  - a bar graph of the last 14 days (UTC days): trips saved and Plan B requests per day
  - the total number of Plan B requests and of accepted Plan B options
  - the configured rate limits (Plan B requests per trip per 10 minutes, place searches per caller per minute)
- **Given** I enter a wrong key, or none **when** I tap "Show" **then** I see "Wrong key" and no figures; the API answers 404.
- **Given** the owner key is not set up on the server **when** anyone calls the dashboard API **then** it always answers 404 (the dashboard is off).
- **Given** I reload the page **when** it loads again **then** I have to enter the key again.

**Constraints**
- Counts only: never trip content, destinations, place names, activity names or tokens (C-G8).
- The key is sent in the `Authorization: Bearer` header, never in the URL. The server keeps only a hash of it (`ADMIN_KEY_HASH`), like the trip tokens (REQ-4.1). The page keeps the key only in memory.
- `noindex` and `Referrer-Policy: no-referrer`. Works at 390 px and at laptop width. "Show" has a loading state and a clear error message on failure (C-G11).
- No outside service is called; nothing leaves the app.

**Edge cases**
- Database unavailable → "Database unavailable", and the other figures show as unavailable.
- No activity in the last 14 days → empty bars with "No activity yet".
- A key with characters a header cannot carry (emoji, spaces, accented letters) → "Wrong key" straight away; nothing is sent to the server (such a key can never be right: a generated key uses letters, digits and symbols only).
- Trips deleted before today are not in "trips saved" (they are gone); Plan B requests come from the anonymous events, which stay after a trip is deleted (decision O1), so those bars stay complete.

**Risks & assumptions**
- The page shows how much the app is used to anyone who has the key: keep it in the password manager.
- A live "who is rate-limited right now" figure is not possible: the rate-limit counters do not record which limit they belong to (the limit's name is part of the hashed key).

---

## Open questions

| # | Question | Options | Status |
|---|---|---|---|
| Q1 | Label of the button that fills the form from typed text (REQ-1.2) | "Use my plan" · "Let's go!" | Open: decide after user testing or with the final UI texts |

---

## Decision log

| # | Decision |
|---|---|
| 1 | Trips can be edited after creation (REQ-1.6). |
| 2 | Plan update replaces the affected activity; later activities don't move. |
| 3 | Location: device location first, then manual entry, then the trip destination. |
| 4 | Disruption rules and travel times as in REQ-2.3; may be revised after testing. |
| 5 | Validation: open for at least 60 more minutes, no arrivals after 22:00 when no activity follows; unknown opening hours are shown with a warning. May be revised after testing. |
| 6 | Limits: 1–14 days, 1–10 people, 5,000 characters for import, 300 for free text, 3 refreshes, English only. |
| 7 | Rain flag at 50% precipitation probability. |
| 8 | Automatic deletion is opt-in (30 days after the trip ends); otherwise data is kept for at most 3 months after the trip ends; manual deletion is always possible. |
| 9 | Transport defaults to walking and public transport. |
| 10 | Manual deletion (REQ-4.5) and edit trip (REQ-1.6) are part of the MVP. |
| 11 | Trip creation is one Create trip screen: text box (faded placeholder sample) + form, no method choice. Pasting fills the form automatically; typed text fills it via a button. Text fills only empty fields; differing values ask "Use that?". The form is the review step. (14 Dec 2026) |
| 12 | Options that are already planned in the trip are not skipped. The card says "Already planned"; choosing offers Move / Keep both / Cancel. Moving leaves a free slot with a hint to edit the trip or use Plan B on that day. Ideas for a future day are Later. (14 Dec 2026) |
| 13 | Rejecting options ("Not now", "Not for us") is Later (recommendation feedback). In the MVP, refresh excludes options already shown in the session (REQ-2.5). (14 Dec 2026) |
| 14 | Positioning: "Your always-on travel companion" is the umbrella; Plan B is the hero feature of the MVP. Landing page: headline "Plans change. Your day doesn't have to." and 3 steps Add your trip → Follow your day → Plans change? (14 Dec 2026) |
| 15 | Navigation: tab bar Today / Trip / Share / Settings on the owner link, Today / Trip on the share link; no tab bar before a trip is saved; Today is greyed out outside the trip dates. The overview keeps "Edit trip" and gets "Open today"; Share and Delete move to their tabs (REQ-1.5, 1.7). (14 Dec 2026) |
| 16 | Plan B entry: a "Change of plan?" button opens the Plan B sheet; a tap on a reason starts immediately; text typed first is sent with it; "Find Plan B" is for text only; "Plan B for rain" on outdoor activities flagged "Rain likely" (REQ-2.1, 2.2). (14 Dec 2026) |
| 17 | Option cards show check badges (Open, Reachable, Fits your group, Before [time]); "Change reason" and "Change location" are offered below the options and when nothing (more) is found (REQ-2.3, 2.5). (14 Dec 2026) |
| 18 | After accepting a Plan B, a toast says "Plan updated. Your group sees it when they reload the link." with no button, so the owner isn't led to think the link must be shared again; the Share tab says "This link always shows the latest plan." (REQ-2.6, 4.2). (14 Dec 2026, revised: earlier version had a "Share" button) |
| 19 | Share tab: Copy link, "Share via…" (device share menu), "View as companion", warning not to share the owner link; companions see a "View only" banner. Settings tab: automatic-deletion switch, privacy link, Delete trip (REQ-4.2, 4.4, 4.5). (14 Dec 2026) |
| 20 | Screens S1–S14 and dialogs/toasts D1–D7 confirmed as the basis for the user flow (design canvas "Let's Go? screen samples (MVP)"); the look is still open. The demo is shown on a laptop, so every screen must also work well at laptop width. (14 Dec 2026) |
| 21 | Owner link by email: option A, an "Email it to me" button in the "Trip saved" dialog that opens the user's own email app (`mailto:`) with the link filled in. No email is sent or stored by Let's Go?. Option B (the app sends the email, ~1½–2 days, needs email addresses) was not chosen for the MVP (REQ-4.1). (14 Dec 2026) |
| 22 | Until the AI features (week 4+), a rule-based picker selects the 2–3 options and writes a fact-based hint; the AI selection in REQ-2.3 and the AI reading of pasted text (REQ-1.3) follow later. Places, opening hours, travel times and the four checks stay real. (17 Dec 2026) |
| 23 | MVP travel times: for "Walking and public transport" the route matrix uses **walking** (public-transport routes are added later, so both can be offered); "Car" uses driving. Travellers are told that times are walking times (REQ-2.3). (18 Dec 2026) |
| 24 | Data that leaves the app is always disclosed: where it is sent, the user gets a short notice at that point and the privacy notice (REQ-4.3) lists what is sent to each service. (18 Dec 2026) When Plan B starts without the location step (location already allowed, or "Plan B for rain"), the waiting state says: "Your location (or your trip destination) is sent to Google and our weather provider to find places. It is not saved." (23 Dec 2026, task 11e; no new data flow) |
| 25 | A place with unknown opening hours **and** an unknown category is not offered in the MVP (too little to trust). A place with only one of the two unknown is still shown, with the warning where it applies. Also left out: a generic area record, i.e. a place whose name is only the town or district name of its own address (e.g. "Heidelberg" at "69117 Heidelberg-Altstadt"). To be reconsidered in MVP 2. (18 Dec 2026) |
| 26 | Plan B is not only about indoor places: for Bored and Traffic (and free text, which is treated like Bored in the MVP) historical places, tourist attractions and parks are searched too, and places are filed as `historical`, `attraction` or `park`. Districts such as the old town come from the places provider as real places; a place that is only the name of the town is still not offered (decision #25). (18 Dec 2026) |
| 27 | Child safety first for mixed places: a place with an adult-only type (bar, night club, casino) next to its main type is treated as adult-only for groups with children, because the group-fit check only sees one category. A café, coffee shop or restaurant with a side "bar" is excepted, as many family cafés list one (real data: Café Extrablatt). (18 Dec 2026) |
| 28 | Medical places (hospital, doctor, dermatologist, dentist, dental clinic, physiotherapist, medical lab) are filed as `clinic`, not as a leisure type Google also lists (real data: a dermatology practice listed as a spa), wherever the medical type appears in the Google types. Exceptions: adult-only types still win for children (#27); a place with a pharmacy type stays a pharmacy; a place whose main type is a café or restaurant keeps its category. `clinic` is offered for Sick only; Sick searches pharmacies, hospitals and cafés, ranked pharmacy and clinic first, then café, and offers nothing else (no bar, spa or other filler). Google Places has no urgent-care type, so "hospital" stands for emergency care in the MVP. Going back to the accommodation needs a new trip field and is a follow-up (plan F10). (18 Dec 2026) |
| 29 | Share token is derived: HMAC-SHA256 of the owner token with a server-only secret (`SHARE_TOKEN_SECRET`), only its hash is stored. REQ-4.1 ("only a hash is stored") and REQ-4.2 ("a separate token") still hold, and the owner can see the share link again. A missing or invalid secret makes saving and opening trips fail. If the secret is changed to another valid value, share links already sent keep working, but the owner's Share tab cannot show the link until the owner creates a new one ("Create a new share link", task 14). (20 Dec 2026) |
| 30 | The landing page has no separate value statement; the umbrella line and the headline carry the message. Dropped on request while building task 8. (21 Dec 2026) |
| 31 | The landing page shows a short privacy note under "Start a trip" ("No account needed. Your trip is deleted at the latest 3 months after it ends."). It matches the maximum retention in REQ-4.4. (21 Dec 2026) |
| 32 | A trip's start date may be in the past (travellers use Let's Go? while already travelling), but not more than 14 days before today. A past start date shows the warning "These dates are in the past" and does not block saving; more than 14 days back is an error at the start date (REQ-1.4). The rule is checked in the form only; the server does not check it yet. (21 Dec 2026) |
| 33 | "Today" (REQ-1.7, 3.1) is the device's local date, not the destination's. Planning from another time zone can show the wrong day as Today; accepted for the MVP, a destination time zone is a later release (plan follow-up F20). (22 Dec 2026) |
| 34 | The daily view shows a "Now" marker from the device clock (same limitation as "Today", decision #33 and follow-up F20). Opening hours, walking time to the next activity and place photos need a Places or Routes call per activity and a new outside data flow (CLAUDE.md §5.9), so they are planned for a later release (plan follow-up F21); "Undo last change" comes with REQ-2.6 (F22). (22 Dec 2026) The "Free slot" display (REQ-3.1) needs activities moved by Plan B (REQ-2.6), so it is also a later release. |
| 35 | The trip overview shows only the number of activities per day ("3 activities planned"), so the cards stay short; the activities are on the daily view (REQ-3.1). Replaces "up to 3 activities, plus +N more" (REQ-1.5). (22 Dec 2026) |
| 36 | The daily view's links to the neighbouring days are labelled with the date ("Mon 21 December") instead of the words "Previous" and "Next": the date says more about where the link goes. REQ-3.1 reworded. (22 Dec 2026) |
| 37 | Plan B works on trip days only. Outside the trip dates the "Change of plan?" button is disabled with a short message and the server refuses the request (`outside_trip_dates`); nothing is ever added to a day outside the trip. Replaces the earlier rule that allowed Plan B outside the dates with a note and added the option to the nearest trip day (REQ-2.1, 2.6, 1.7, 3.1). Changing the dates is done in Edit trip (REQ-1.6). (22 Dec 2026) A Plan B is always for now, so the button works on today's page only: a later trip day shows it disabled with "Plan B works on the day itself. To change this day's plans, edit your trip.", a past day does not show it (task 11e, owner decision). |
| 38 | The 60-second limit of Plan B (the "90% within 60 seconds" measure and cancelling a request that runs longer, REQ-2.3) is a goal for a later release, not an MVP criterion. The MVP keeps the per-provider time limits and shows the progress text; an overall deadline with end-to-end cancellation (plan follow-up F28) comes later. (23 Dec 2026) |
| 39 | Within a Plan B session the traveller can change their choice: choosing another option of the same session (any set shown) changes the activity of the earlier choice, no second activity is added, the original activity is not restored (undo is Later). "Show other options" keeps working after a choice. Each choice is logged as an anonymous accepted event with its option ID. (23 Dec 2026) Reopening the pop-up continues the session (also after a choice); "Change reason", "Change location" or a page reload start a new one (task 11e review, owner decision). |
| 40 | A place that is already in the trip at a time today that has already passed reads "You were here today at [time]" on the option card, not "Already planned today" (task 11d review): the visit is over, so it is not a plan. |
| 41 | The daily view's Plan B button is called **"Change of plan?"** (it was "Something changed?"), in teal and centred at the bottom of the screen. The Plan B sheet is a centred pop-up in the app's dark style, with the five reasons in two rows (three, then two), each with an icon and a word (task 11d, owner decision). The pop-up has no title or intro line: the reasons start it. The trip overview and the daily view use white cards with dark text like the Create trip screen; text on the photo is white and bold (task 11e, owner decision). |
| 42 | Operations get their own epic (E5). REQ-5.1: a public health endpoint `GET /api/v1/health` checks the database (`select 1`, 5 s limit) and answers 200 or 503 with only a status, no rate limit; a daily GitHub Actions workflow checks production and emails the owner on failure. No new outside service; the preview environment stays a hand check (follow-up F33, owner decision). (25 Dec 2026) |
| 43 | REQ-5.2: a system dashboard at `/system` for the owner, behind an owner key sent in the `Authorization: Bearer` header; the server keeps only its SHA-256 hash (`ADMIN_KEY_HASH`) and the dashboard is off when it is not set. Counts only, no trip content; the graph shows trips saved and Plan B requests per UTC day for 14 days; rate limits are shown as configured values. A dashboard of Plan B reasons is a later feature (backlog F34). (25 Dec 2026, owner decision, F35) It opens from a "System" link in the footer of every page, next to "Privacy" (REQ-1.1); without the key the page shows only the key field (owner decision, 25 Dec 2026). |
| 44 | REQ-1.6: the removed-days warning uses the singular for one activity ("1 activity on removed days will be deleted. Continue?"), the plural otherwise. Nothing is counted when a trip date is missing or not a real date, or the end is before the start (the form's own checks report those); activities without a real day are never counted (C4 slice 1, owner decision, 25 Dec 2026). |
| 45 | REQ-1.6 (C4 slices 2 and 3, owner decisions, 27 Dec 2026): past days of a trip can't be edited; today and later days can. Once the trip has started, the start date and the activities before today are locked, and the end date can't be before today; destination, group and transport stay editable. An ended trip can't be edited. This replaces the 14-days-in-the-past rule for editing. The server checks the rule too, with the device's date sent as `today`. Activities carry an `id`; a save updates them by ID (changed rows are updated, new ones added, removed ones deleted) and never deletes and re-inserts them, so Plan B requests keep pointing at the right activity. The automatic-deletion choice and the accommodation aren't edited here and are kept. The Edit trip screen has no tab bar (REQ-1.7). |
| 46 | REQ-2.6, task C4b (owner decision, 27 Dec 2026): Plan B never replaces an activity the traveller wasn't shown. Every Plan B answer names its target (`affectedActivity`, with its id, or null: a choice is added). Each option set keeps its own target; the pop-up shows it ("Instead of: …" / "Ideas for now") and the confirmation says "This replaces [activity] ([time])." or "This is added to today's plan.". The Plan B request names its activity by id when the screen has one, so two activities with the same name and time can't be mixed up (B-31). Confirm sends what it showed (`affectedActivity`: id, day, time, name and place; after a choice in the session, that Plan B activity, so changing the choice still updates the same activity). Because an edit keeps ids (decision #45), the server compares the content too: it saves only when its target is still exactly that activity, unchanged, and on today's plan; otherwise nothing is saved and the traveller is asked to look for Plan B again. This also applies to an old tab (no more "the last choice wins") and to choosing the same option again after an edit changed its activity. This replaces "every card of a session replaces the session's activity" (decision #39) for the first choice. |
| 47 | REQ-1.6, C4 slice 3 (owner decisions, 1 Jan 2027): the destination note is a dialog before saving with "Continue" and "Cancel", and the same dialog also asks the removed-days question when both apply; changing the destination keeps the activities (a wrong pick from the list or a new base nearby still fits them; unwanted ones are removed by hand); there is no undo after "Continue" (the dialog is the safeguard); activities on past days are shown as locked cards, not collapsed; after saving, the overview shows "Trip saved". |

---

## Change log

| Version | Date | Change |
|---|---|---|
| 1.0 | Dec 2026 | First version |
| 1.1 | 14 Dec 2026 | REQ-1.1 one "Start a trip" button; REQ-1.2 now the single Create trip screen (text + form); REQ-1.3 now "Fill the form from text"; REQ-1.4 now "Trip form and saving"; "Already planned" handling in REQ-2.3, REQ-2.6 and free slots in REQ-3.1; glossary, out of scope and decision log (11–13) updated |
| 1.2 | 14 Dec 2026 | Fill button label made an open question (Q1: "Use my plan" or "Let's go!"); new "Open questions" section |
| 1.3 | 14 Dec 2026 | REQ-1.1 landing texts: companion umbrella, headline, 3 steps (Add your trip → Follow your day → Plans change?); decision log #14 |
| 1.4 | 14 Dec 2026 | User flow decisions: new REQ-1.7 Navigation (tab bar); REQ-1.5 "Open today"; REQ-2.1/2.2 "Something changed?" sheet, tap starts immediately, text + tap combined, "Plan B for rain"; REQ-2.3/2.5 check badges, "Change reason"/"Change location"; REQ-2.6 share toast; REQ-3.1 wording; REQ-4.1 "Trip saved" dialog; REQ-4.2 Share tab, "Share via…", "View as companion", "View only" banner; REQ-4.4/4.5 Settings tab and checkbox wording; glossary, out of scope and decision log (15–20) |
| 1.5 | 14 Dec 2026 | REQ-2.6 toast is text only ("Plan updated. Your group sees it when they reload the link."), no Share button; REQ-4.2 Share tab line "This link always shows the latest plan."; decision log #18 revised |
| 1.6 | 14 Dec 2026 | REQ-4.1 "Email it to me" button in the "Trip saved" dialog (opens the user's own email app; nothing sent or stored by the app); decision log #21 |
| 1.7 | 17 Dec 2026 | Scope change: AI option selection (REQ-2.3) and AI reading of pasted text (REQ-1.3) move to week 4+, after the 2 Jan demo; a rule-based picker is used until then; decision log #22 |
| 1.8 | 18 Dec 2026 | Task 4 findings: MVP travel times are walking times (REQ-2.3, 2.4, decision log #23); everything sent to outside services is disclosed in context and in the privacy notice (REQ-1.4, 2.3 location sentence, 4.3, decision log #24); places with both opening hours and category unknown, and generic area records, are left out (REQ-2.4, decision log #25) |
| 1.9 | 18 Dec 2026 | REQ-2.3: Bored and Traffic also consider historical places, tourist attractions and parks (new criterion and disruption rules rows); decision log #26 |
| 1.10 | 18 Dec 2026 | REQ-2.4: a place with an adult-only type next to its main type counts as adult-only for children (café or restaurant with a side bar excepted); decision log #27 |
| 1.11 | 18 Dec 2026 | REQ-2.3: Sick prefers pharmacy and hospital (as `clinic`), then café; medical places are offered for Sick only and Sick offers only pharmacy, clinic and café; the hint says "open 24 hours" for all-day places; decision log #28 |
| 1.12 | 20 Dec 2026 | Decision log #29: derived share token and its behaviour when the secret is missing or changed; REQ-4.2 constraint |
| 1.13 | 21 Dec 2026 | REQ-1.1: the one-line value statement is removed from the landing page; decision log #30 |
| 1.14 | 21 Dec 2026 | REQ-1.1: privacy note under the "Start a trip" button; decision log #31 |
| 1.15 | 21 Dec 2026 | REQ-1.4: start date may be in the past, up to 14 days back, with a warning; decision log #32 |
| 1.16 | 22 Dec 2026 | REQ-1.7: risk line "Today" is the device's local date; decision log #33 |
| 1.17 | 22 Dec 2026 | REQ-1.5: day cards show the number of planned activities; REQ-3.1: "Now" marker, Indoor/Outdoor label, later-release constraint; decision log #34 and #35; REQ-3.1: the "Free slot" criterion is a later release; the neighbour links carry the date, not the words "Previous" and "Next" (decision log #36) |
| 1.18 | 22 Dec 2026 | Task 11: Plan B works on trip days only (REQ-2.1, 2.6, 1.7, 3.1); decision log #37 |
| 1.19 | 23 Dec 2026 | REQ-2.3: the 60-second measure and the 60-second cancel edge case are marked as later release; decision log #38 |
| 1.20 | 23 Dec 2026 | REQ-2.6: the traveller can change the choice within a Plan B session (new criterion and edge cases); decision log #39 |
| 1.21 | 23 Dec 2026 | REQ-2.6 edge case: choosing the already-chosen option again adds it again when its activity was deleted |
| 1.22 | 23 Dec 2026 | REQ-2.3: "Already planned" card wording for an earlier activity today ("You were here today at [time]"); decision log #40 |
| 1.23 | 23 Dec 2026 | The Plan B button is renamed "Change of plan?" in REQ-1.7 glossary, REQ-2.1, 2.3, 2.6, 3.1 and the decision log; REQ-2.1 constraint: pop-up look and reason layout; decision log #41 |
| 1.24 | 23 Dec 2026 | Task 11e: REQ-2.1 "Plan B for rain" starts with no reason and no location step, results in the pop-up, device location only when already allowed, else the trip destination; a reason tap skips the location step when location is already allowed (backlog B-27); tap count constraint; REQ-3.2 "Plan B for rain" button on the owner link; decision log #24 waiting-state sentence, #41 pop-up without title, white cards; REQ-2.6 edge case and decision log #39: reopening the pop-up continues the session until Change reason, Change location or a reload |
| 1.25 | 23 Dec 2026 | Task 11e code review: REQ-2.6 confirmation titled "Choose this place?" with the place name (owner decision); REQ-2.6 edge case: toast "Plan updated. Reload the page to see it." when the day cannot be reloaded; REQ-3.2 "Plan B for rain" on today's activities (matches REQ-2.1) |
| 1.26 | 23 Dec 2026 | Task 11e (owner decision): "Change of plan?" works on today's page only; disabled with "Plan B works on the day itself…" on a later trip day; not shown on a past day (REQ-2.1, REQ-3.1, decision log #37) |
| 1.27 | 25 Dec 2026 | Follow-up F33: new epic E5 Operations with REQ-5.1 Health check (`GET /api/v1/health`, 200/503, daily GitHub Actions check on production); decision log #42 |
| 1.28 | 25 Dec 2026 | F35: REQ-5.2 System dashboard (`/system`, owner key, counts only, 14-day graph); decision log #43. Review (owner approved): the migration date is the creation date of the latest migration; "due for deletion within 7 days" counts deletion dates up to today + 6 (a trip is deleted once its date has passed, REQ-4.4); an empty key also shows "Wrong key"; REQ-1.1 and REQ-5.2: a "System" link in the footer opens the dashboard (owner decision); edge case: a key a header cannot carry (emoji, spaces) shows "Wrong key" without a request |
| 1.29 | 25 Dec 2026 | C4 slice 1 (owner decision): REQ-1.6 removed-days warning says "1 activity" for one; decision log #44 |
| 1.30 | 27 Dec 2026 | C4 slices 2 and 3 (owner decisions): REQ-1.6 past days locked, today editable, ended trip not editable, start date not before today, Cancel returns to the overview, edits keep each activity's identity; REQ-1.5 "Edit trip" only until the trip ends; REQ-1.7 no tab bar on the Edit trip screen; REQ-1.6 edge case: an edit during a running Plan B; decision log #45 |
| 1.31 | 27 Dec 2026 | Task C4b (owner decision): REQ-2.6 every option set says what a choice replaces (from the server), the confirmation says "This replaces [activity] ([time], [place])." or "This is added to today's plan.", a changed plan refuses Confirm with "Your plan changed while you were choosing. Please look for Plan B again."; the request names its activity by id (B-31); Confirm sends the shown activity (id, day, time, name, place) and a changed, moved, deleted or newer-replaced activity refuses the save, also from an old tab and for the already chosen option (B-44); REQ-1.6 edge case aligned; decision log #46 |
| 1.32 | 1 Jan 2027 | C4 slice 3 (owner decisions): REQ-1.6 destination note as a dialog before saving (with the removed-days question in the same dialog), activities kept, "Trip saved" after saving, past-day activities as locked cards, ended trip's edit page and server refusals shown as themselves (B-45), the edit screen loads the trip fresh before showing the form (review D1); decision log #47 |
