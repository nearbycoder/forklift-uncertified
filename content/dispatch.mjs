// Compact authoring format. Positions are [x, deck height, z] in metres.
// An aisle fixture is [type, x, z, width, travel, starting phase, yaw degrees].
// Each site is paired with a unique environment by its stable index in this array.
export const modes = [
  ['Career','Get promoted before anyone finds your references.','briefcase'],
  ['Precision','One damage claim ends the shift. Breathe out before braking.','target'],
  ['Destruction','Ninety seconds to turn an inventory into an itemized deduction.','burst'],
  ['Pallet Puzzle','Build the exact stack in the diagram. Lower deck goes first.','layers'],
  ['Rush Hour','Two pallets, two bays and a driver with the engine running.','clock'],
  ['Warehouse Jenga','Extract the marked pallet without disturbing the supporting tower.','tower'],
  ['Million-Dollar Delivery','Move a seven-figure shipment through the slalom intact.','diamond'],
  ['Forklift Olympics','Drive through the numbered gates, then bowl over the giant pins.','trophy'],
  ['Night Shift','Keep the freight moving when the lights and the robots disagree.','moon'],
  ['Sandbox','Build an aisle, spawn any shipment, and test a very small theory.','box'],
  ['ASMR','No timer, invoice or announcements. Just you and some tidy pallets.','sound'],
  ['Cooperative Chaos','Two operators share the floor. Pass a load from one truck to the other.','crew'],
  ['Daily Shift','Same UTC manifest for every operator. One more day to forget the brakes.','calendar']
].map(([name,description,icon],id)=>({id,name,description,icon}));

export const ranks = [
  'Temporary Warehouse Associate','Probationary Forklift Operator','Barely Qualified Operator',
  'Certified-ish Operator','Senior Pallet Enthusiast','Warehouse Supervisor',
  'Director of Property Damage','Vice President of Logistics','Chief Forklift Officer'
];
export const thresholds = [0,240,660,1260,1980,2790,3780,5040,6600];
export const medals = [
  ['This Is Why We Have Insurance','File your first damage claim.'],
  ['One Pallet, Forty Thousand Dollars','Lose at least $40,000 in one impact.'],
  ['Fork Around and Find Out','Take a rocket forklift for a spin.'],
  ['OSHA Would Like a Word','Chain five accidents in a single shift.'],
  ['Employee of the Month, Somehow','Finish a delivery without damage.'],
  ['Structural Integrity Is a Suggestion','Collapse a rack.'],
  ['Your Certification Has Been Revoked','Cross $1 million in damages.'],
  ['The Great Eggpocalypse','Break a pallet of eggs.'],
  ['Fine Print','Finish a precision shift.'],
  ['One Hand Washes the Forks','Clear at least twenty pieces in a shift.'],
  ['Working Through Lunch','Complete a daily shift.'],
  ['There Is No I in Liability','Complete a two-operator handoff.'],
  ['A Very Tall Order','Complete the tower extraction.'],
  ['In the Interest of Time','Finish a rush shift.'],
  ['All the Way Up','Finish all 24 career contracts.'],
  ['In the Black','Earn the Chief Forklift Officer badge.']
];

export const staff = [
  ['Mara Bell','Supervisor','Everything is fine. I just need you to define “everything” very narrowly.','I have upgraded the incident from “unthinkable” to “Tuesday.”','You’re doing great. I might take the rest of lunch.'],
  ['Len Parks','Safety inspector','I see you’ve put the safety cone inside the risk. Creative.','Hold that pose. The diagram in my report needs a villain.','I’ve ticked “No” next to “Is it still falling?”'],
  ['Edna Pike','Forty years on the forks','Lift it just clear. Forty years ago they’d have trained you twice as long.','That rack had two good weeks left in it.','Nice. Now try getting the wrapper off a sandwich in those gloves.'],
  ['Cal Pivot','Productivity manager','Keep the boxes inside the cells. It makes my spreadsheet feel safe.','I’m adding a column. I may need a wider monitor.','That’s the first green cell since March.'],
  ['Drew Lane','Delivery driver','I’ve been here ten minutes. My truck thinks I live here.','Leave the pieces on the dock. I can count them in traffic.','We made it. I can still get stuck behind the same bus.'],
  ['Nico Quill','Intern, priceless goods','I wrote “careful” on every side, including the inside.','Do you think the museum kept the receipt?','They’re letting me sign for a second thing.'],
  ['June Ledger','Accountant','I have the calculator open. Please let it go to sleep.','That comma was my whole department’s travel budget.','I’m saving this receipt for the quarterly meeting.'],
  ['Lyle Profit','Chief executive','Our robots can now replace the people who had to apologize for our robots.','Let’s call that an unplanned open floor concept.','I knew my decision to delegate this would pay off.']
].map(([name,role,start,damage,success])=>({name,role,start,damage,success}));

export const disruptions = [
  ['Rush order','Dispatch pays a $450 bonus if the next delivery lands in 45 seconds.'],
  ['Missing paperwork','The driver accepts a horn blast as a legally dubious signature.'],
  ['Belt reversal','The conveyor is taking returns. Keep clear of the incoming end.'],
  ['Power outage','Emergency lights only. Powered machinery has stopped.'],
  ['Wrong labels','Six seconds of mislabeled freight. Follow the blue brackets.'],
  ['League night','A bowling ball shipment has voted to become independent.'],
  ['Safety inspection','Stay below 8 km/h for a clean inspection bonus.'],
  ['Robot confusion','The assistants have confused the floor plan with a dance routine.'],
  ['Big announcement','Our new inflatable spokesperson has claimed the center aisle.'],
  ['Wrong dock','Dispatch rerouted your delivery. Follow the updated gold marker.'],
  ['Executive tour','Tap the horn to greet management. Silence is a career decision.'],
  ['Domino policy','A box tipped over. The rest are observing company protocol.']
];

const p = (name,job,staff,cargo,pickup,drop,mechanic,direction,fixtures,aisles)=>({
  name, job, staff, cargo, pickup, drop, mechanic, direction, fixtures, aisles
});

export const sites = [
  p('Intake & Distribution','Lunch coverage',0,0,[0,0,8],[0,0,-5],'floor',
    'Take the antique glassware straight ahead to the gold bay. Mara gets back at two. It’s been two since Monday.',
    [['post',-2.8,3],['post',2.8,3],['sign',-3.5,-7],['box',3.4,0]], [[-6,5,90],[6,5,-90],[-6,1.4,90],[6,1.4,-90],[-6,-2.2,90],[6,-2.2,-90]]),
  p('Cathode & Sons','Widescreen delivery',4,1,[0,0,8],[0,.76,-15.08],'load',
    'Lift the screen above the 76 cm truck bed. Ease it past the striped posts and leave the entire pallet inside.',
    [['post',-1.88,0],['post',1.88,0],['post',-1.88,-7],['post',1.88,-7],['belt',6,2,5,-.65]], [[-4,6,90],[4,6,-90],[-4,-5,90],[4,-5,-90]]),
  p('Pike Fine China','A saucer from above',2,4,[0,2.1,5],[0,0,13],'rack',
    'Raise the forks to the blue line at 2.19 m. Back out before lowering. Leave the other dishes exactly where they are.',
    [['post',-2.25,6],['post',2.25,6],['sign',3.4,11],['box',-1.3,0]], [[-3.2,5,0],[3.2,5,0],[-5,0,90],[5,0,-90]]),
  p('Flatpack Annex','Some disassembly required',1,25,[0,0,8],[3.5,0,-8],'move',
    'The returns desk has grown a wall of crates. Push a lane open or go around the left side.',
    [['crate',-1.7,2],['crate',0,2],['crate',1.7,2],['crate',3.4,2],['crate',5.1,2],['block',-4,-3,4]], [[-7,6,90],[7,6,-90],[6,-4,90],[1,-11,0]]),
  p('Apex Motor Salon','Zero miles on the clock',6,8,[0,0,9],[-3,0,-8],'slalom',
    'Carry a new sports car through the showroom without adding a door. Take the turns wide and slow.',
    [['post',-1.8,4],['post',1.8,4],['block',-1,0,4],['post',5,-2],['block',2,-5,4.5],['sign',-6,-9]], [[-7,-2,90],[7,2,90],[-3,-12,0],[4,10,0]]),
  p('Till Debt Do Us Part','Cake expectations',5,2,[0,0,9],[0,0,-9],'gate',
    'The arch goes up every eight seconds. Wait for a full opening. The bride has already paid for four tiers.',
    [['gate',0,1,7.5,3.8],['block',-6,1,4.4],['block',6,1,4.4],['post',-1.9,-4],['post',1.9,-4]], [[-5,7,90],[5,7,-90],[-5,-8,90],[5,-8,-90]]),
  p('Last Chance Groceries','The eggspress lane',4,14,[0,.76,-15.08],[0,0,-3],'unload',
    'Take the eggs off the center truck and reverse into Receiving. Do not make an omelet.',
    [['belt',4,-5,5,.8],['robot',0,-8,1,4],['post',-2,-12],['post',2,-12]], [[-4,-11,90],[4,-11,-90],[-5,-2,90],[5,2,0]]),
  p('Museum of Near Misses','The upper collection',5,11,[0,4.2,3],[-4,0,12],'rack',
    'Approach at 4.29 m, lift the idol clear, then back out of the archive before lowering. Its plinth is on your left.',
    [['sign',-2,8],['post',2.4,8],['box',3,12]], [[-3.15,3,0],[3.15,3,0],[-6,-3,90],[6,-3,90]]),
  p('Water Features Unlimited','Everybody stays in the tank',2,3,[0,0,9],[2.8,0,-9],'wet',
    'Watch the extra tonne on the front axle. Water on the floor cuts your traction. Sweep it up if necessary.',
    [['wet',0,3],['wet',1,-5],['block',-2,0,4],['post',4,0],['robot',3,-3,1,3]], [[-6,5,90],[6,6,-90],[-4,-6,90],[6,-7,-90]]),
  p('Gate Delay International','Final boarding crawl',4,20,[0,0,9],[0,.76,-15.08],'load',
    'The baggage carts have right of way. Get one oversized crate through security and onto the truck.',
    [['robot',0,3,1,6,1.5],['robot',0,-4,1,6,3.7],['gate',0,-8,6,4],['post',-3.42,-8],['post',3.42,-8]], [[-6,7,0],[6,7,0],[-5,-9,90],[5,-9,90]]),
  p('TipTop Toy Works','Block party',3,10,[0,.16,6],[0,0,-7],'belt',
    'Catch the display on the moving belt before it reaches the rejects bin. Collect it from the floor if it gets away.',
    [['belt',0,6,9,.38],['sign',-4.7,5],['float',0,1],['pin',3,-3],['pin',2,-3]], [[-6,3,90],[6,3,-90],[-6,-5,90],[6,-5,-90]]),
  p('Transparent Accounting','Handle without looking',6,6,[0,0,8],[0,2.1,-6],'store',
    'Put the blown glass in the marked rack. Raise until the runners are above the orange beam, then drive forward slowly.',
    [['post',-1.5,0],['post',1.5,0],['post',-1.5,-3],['post',1.5,-3]], [[-3.2,-6,0],[3.2,-6,0],[-4,3,90],[4,3,-90]]),
  p('Orbital Freight Deck','Space available',7,16,[0,0,8],[0,0,-9],'orbit',
    'Gravity is on the economy plan. Stop early and wait for the meter to settle before accelerating again.',
    [['gate',0,0,6,4],['float',2,4],['float',-3,-6],['block',-5,0,4],['block',5,0,4]], [[-6,7,0],[6,7,0],[-6,-7,0],[6,-7,0]]),
  p('Sublevel Zero','Peer review pending',5,19,[0,0,7],[0,.76,-15.08],'load',
    'Carry the prototype to the center truck. The containment doors alternate. Sudden deceleration may release the research.',
    [['gate',0,2,8,4,0],['gate',0,-5,8,4,4],['post',-4.33,2],['post',4.33,2],['robot',0,-10,1,3]], [[-5,2,90],[5,2,-90],[-5,-5,90],[5,-5,-90]]),
  p('The Floating Floor','Moving day',2,12,[0,.2,6],[0,.2,-6],'barge',
    'Take the gelatin off one shuttle and set it on the other. Both shuttles keep moving during the handover.',
    [['barge',0,6,3.8,2.2,0],['barge',0,-6,4,2.4,2],['horse',-5,0,3,.14],['horse',5,0,3,.14],['post',-2,1],['post',2,1]], [[-7,6,90],[7,6,90],[-7,-6,90],[7,-6,90]]),
  p('Mostly Automatic','Outsmart a vacuum',7,24,[0,0,9],[-3,0,-9],'machines',
    'Find a gap in the robot traffic. The vending machine cannot make change after an impact.',
    [['robot',0,4,1,6,1],['robot',-1,0,1,6,4],['robot',0,-4,1,7,2],['belt',4,-8,6,-.7],['post',-5,-5]], [[-7,2,90],[7,2,-90],[-7,-7,90],[7,-7,-90]]),
  p('Minus Twenty Logistics','Cold storage',1,9,[0,0,8],[0,0,-9],'ice',
    'Brake before the blue patches. The champagne tower has no traction control, despite the brochure.',
    [['wet',0,3],['wet',-1,1],['wet',0,-1],['wet',1,-3],['gate',0,-5,7,3.7],['sign',4,-5]], [[-4,4,90],[4,4,-90],[-4,-1,90],[4,-1,-90]]),
  p('Growing Concerns','Freight elevator',0,26,[0,0,8],[0,.18,-6],'elevator',
    'Deliver the bathtub onto the rising platform. It pauses top and bottom. Match its height before pulling the forks free.',
    [['lift',0,-6,3.55,1.8,0],['post',-2.1,-6],['post',2.1,-6],['float',3,1],['wet',-3,1]], [[-5,6,90],[5,6,-90],[-5,-4,90],[5,-4,-90]]),
  p('Standing Ovation Props','Exit stage left',3,18,[0,0,8],[-5,0,-7],'move',
    'Lead a dinosaur through the scenery. The breakaway wall is on back order. The crates will have to do.',
    [['block',2,1,6],['crate',-2.1,1],['crate',-3.9,1],['crate',-5.7,1],['gate',-5,-3,4,4]], [[-8,4,90],[7,4,-90],[-8,-4,90],[4,-4,90]]),
  p('Dry Dock Thirteen','Ship shape',4,5,[0,0,8],[-8,.76,-15.08],'load',
    'Take the chandelier to the west trailer. Dodge the cross traffic and line up before the last narrow approach.',
    [['block',0,-3,6],['robot',-3,2,1,5],['post',-5.5,-9],['post',-9.8,-9],['belt',5,6,4,1]], [[-4,-8,90],[4,-8,-90],[-7,6,0],[7,2,90]]),
  p('Split Decision Lanes','League night',1,21,[0,0,9],[3,0,-10],'bowling',
    'Take the final shipment through the lane next door. The floor is technically already full of bowling balls.',
    [['pins',0,2],['pins',-4,-6],['balls',4,-4],['post',1,-8],['post',5,-8]], [[-6,6,90],[6,6,90],[-7,-5,90],[7,-5,90]]),
  p('Lava Lamp Research','Heat sensitive',6,7,[0,0,8],[0,6.3,-6],'store',
    'Take a high-reach truck. Clear the moving barriers, then put the mirror on the top shelf, above the last beam.',
    [['robot',0,3,1,4,1],['robot',0,-1,1,4,4],['block',-5,1,3],['block',5,1,3]], [[-3.2,-6,0],[3.2,-6,0],[-4,6,90],[4,6,90]]),
  p('Top Floor Benefits','Executive transfer',7,13,[0,0,9],[0,.18,-8],'elevator',
    'Bring the board of directors to the elevator. Seat all ducks before the doors open.',
    [['lift',0,-8,3.8,3.1,1],['gate',0,-3,5,3.3],['post',-2,-4],['post',2,-4],['float',-2,4],['float',2,4],['robot',0,0,1,5]], [[-5,-8,0],[5,-8,0],[-6,4,90],[6,4,-90]]),
  p('Liability Reserve','The last insurable object',0,240,[0,4.2,4],[8,.76,-15.08],'final',
    'Free the Moonlit Cistern from the second shelf. Reverse, lower, then take the east aisle all the way to the waiting truck.',
    [['gate',7,0,5,4,2],['robot',6,-5,1,4],['post',6,-10],['post',10,-10],['block',1,-5,5]], [[-3.15,4,0],[3.15,4,0],[-6,-4,90],[2,-10,90]])
];
