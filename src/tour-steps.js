/* The Neighborhood: first-run walkthrough. THE WORDS LIVE HERE. Edit `text` (12 words or fewer, plain, no prices / fees / times / promises) and `next` freely; no other file needs to change.
   Each step points at a real control on the page. `target` is a list of CSS selectors, tried in order; the first one that is on screen wins.
   route:   'street' (home + the rows) | 'stall' (inside a stall) | 'any'
   requires / unless: a selector; the step only shows when it is (or is not) on the page, so we never teach a button that is not there.
   tap:     tapping the real target counts as doing it and moves on.   click: the "Show me" button taps the real target for the person.
   swipe:   scrolling sideways inside this selector counts as doing it.   sheet: the target lives inside the stall sheet.
   dotAs:   shares another step's progress dot (extra / conditional steps).
   find:    a named finder in tour.js for things with no stable class (the Street / Classic switch another lane is adding). */
"use strict";
window.MUNCHOR_TOUR = {
  key: 'munchor_tour_done',
  how: 'How it works',
  labels: { skip: 'Skip', next: 'Next', done: 'Done', step: 'Step', of: 'of', close: 'Close the tour' },
  steps: [
    { id: 'where', route: 'street', target: ['.r3-loc'],
      text: 'Set your location so nearby kitchens show first.' },
    { id: 'rows', route: 'street', target: ['.r3-chips'],
      text: 'Pick a row: indie kitchens, Restaurant Row (restaurants and food trucks) or shops.' },
    { id: 'view', route: 'street', find: 'viewSwitch',
      text: 'Switch between the 3D hall and a plain Regular list.' },
    { id: 'swipe', route: 'street', target: ['.r3-stage'], band: true, swipe: '.r3-stage', demo: 'swipe',
      text: 'Swipe sideways to walk past every stall.' },
    { id: 'walkin', route: 'street', target: ['#r3card .r3-go', '.r3-card .r3-go'], tap: true, click: true, next: 'Show me',
      text: 'Tap Walk in to open the stall in front of you.' },
    { id: 'walkin2', route: 'street', target: ['.r3-sh .r3-btns .btn.p', '.r3-sh .btn.p'], sheet: true, tap: true, click: true, next: 'Show me',
      text: 'Tap Walk in once more to see the menu.' },
    { id: 'add', route: 'stall', target: ['.r3-oncounter'], requires: '.r3-oncounter .btn.p:not([disabled])', tap: '.r3-oncounter .btn.p',
      text: 'Here is a dish. Tap Add to put it in your cart.' },
    { id: 'closed', route: 'stall', dotAs: 'add', target: ['.r3-oncounter'], requires: '.r3-oncounter', unless: '.r3-oncounter .btn.p:not([disabled])',
      text: 'This stall is not taking orders now. Go back and pick another.' },
    { id: 'menu', route: 'stall', target: ['.r3m-seg'], requires: '.r3m-seg', tap: '.r3m-seg [data-mode="list"]',
      text: 'Tap Full menu to see every dish here.' },
    { id: 'reserve', route: 'stall', dotAs: 'add', target: ['.r3-host'], requires: '.r3-host',
      text: 'Tap here to pick a day and time for a table.' },
    { id: 'bag', route: 'any', target: ['[aria-label^="Your cart"]'], tap: true, last: true, next: 'Done',
      text: 'Your cart lives up here. Open it to review your order.' }
  ]
};

