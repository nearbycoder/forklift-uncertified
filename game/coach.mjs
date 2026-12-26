// Words for Orientation. Blood decides which step comes next and when it is
// done; this file only says it out loud, once per kind of hand.
// {near} and {far} are the hydraulic side and the traction side of the seat.
export const steps=['','settle','fit','key','horn','steer','drive','reverse','raise','lower','enter','hoist','carry','setdown','backout','dismount','stroll','toss','mount','graduate'];
// On a screen the lesson starts at the horn and ends in the cab.
const first=steps.indexOf('horn'),parked=steps.indexOf('backout');
export const lessons=steps.length-2;

const words={
  settle:['Welcome to orientation',{
    pads:'Sit comfortably. Look straight ahead and pull a trigger.',
    hands:'Sit comfortably. Look straight ahead and pinch your fingers together.'}],
  fit:['Make it fit',{
    pads:'Hold both hands out as if on a wheel, where it feels right. Now squeeze both triggers.',
    hands:'Hold both hands out as if on a wheel, where it feels right. Now close both hands.'}],
  key:['Turn the key',{
    pads:'Red key, {near} of the wheel. Grab it and twist your wrist right.',
    hands:'Red key, {near} of the wheel. Pinch it and twist your wrist right.'}],
  horn:['Smack the horn',{
    pads:'The red button in the middle of the wheel. Use any part of your hand.',
    hands:'The red button in the middle of the wheel. Use any part of your hand.',
    keys:'Press H. This is how forklifts say hello.',touch:'Tap Horn. This is how forklifts say hello.'}],
  steer:['Steer left, then right',{
    pads:'Grab the wheel with one hand or two, and turn it.',
    hands:'Grab the wheel with one hand or two, and turn it.',
    keys:'Hold A, then hold D. The back wheels do the turning.',touch:'Slide the left pad left, then right.'}],
  drive:['Drive to the gold bay',{
    pads:'Green lever, {far} side. Push it forward. Let go to stop.',
    hands:'Green lever, {far} side. Push it forward. Let go to stop.',
    keys:'Hold W. Let go to stop on the gold.',touch:'Push the left pad up. Let go to stop on the gold.'}],
  reverse:['Now back up',{
    pads:'Pull the green lever toward you. The {far} screen shows what is behind.',
    hands:'Pull the green lever toward you. The {far} screen shows what is behind.',
    keys:'Hold S. Stop on the gold.',touch:'Pull the left pad down. Stop on the gold.'}],
  raise:['Raise the forks',{
    pads:'Amber lever, {near} side. Pull it toward you.',hands:'Amber lever, {near} side. Pull it toward you.',
    keys:'Hold E.',touch:'Push the right pad up.'}],
  lower:['Lower the forks',{
    pads:'Push the amber lever away until they touch down.',hands:'Push the amber lever away until they touch down.',
    keys:'Hold Q until they touch down.',touch:'Pull the right pad down until they touch down.'}],
  enter:['Drive into the pallet',{
    pads:'Green lever. Both forks go in the openings. The truck helps you stop.',
    hands:'Green lever. Both forks go in the openings. The truck helps you stop.',
    keys:'Hold W. Both forks go in the openings. The truck helps you stop.',touch:'Left pad up. Both forks go in the openings.'}],
  hoist:['Lift the box',{
    pads:'Pull the amber lever until it clears the floor.',hands:'Pull the amber lever until it clears the floor.',
    keys:'Hold E until it clears the floor.',touch:'Right pad up until it clears the floor.'}],
  carry:['Carry it to the gold bay',{
    pads:'Green lever forward. Follow the arrows and let go on the gold.',
    hands:'Green lever forward. Follow the arrows and let go on the gold.',
    keys:'Hold W. Follow the arrows and stop on the gold.',touch:'Left pad up. Follow the arrows and stop on the gold.'}],
  setdown:['Set it down',{
    pads:'Push the amber lever until the pallet is on the floor.',hands:'Push the amber lever until the pallet is on the floor.',
    keys:'Hold Q until the pallet is on the floor.',touch:'Right pad down until the pallet is on the floor.'}],
  backout:['Back out',{
    pads:'Pull the green lever until the forks are clear.',hands:'Pull the green lever until the forks are clear.',
    keys:'Hold S until the forks are clear.',touch:'Left pad down until the forks are clear.'}],
  dismount:['Stretch your legs',{
    pads:'Yellow bar, {far} side. Grab it and lift.',hands:'Yellow bar, {far} side. Grab it and lift.'}],
  stroll:['Walk to the gold square',{
    pads:'Left stick walks. Right stick turns.',hands:'Swing your arms to walk. Or make an L with finger and thumb, and close your hand to land.'}],
  toss:['Throw a bowling pin',{
    pads:'Point at one and squeeze to pick it up. Swing, and let go.',hands:'Point at one and pinch to pick it up. Swing, and let go.'}],
  mount:['Back to the truck',{
    pads:'Grab the yellow bar to climb in. {climb} does it from anywhere.',hands:'Walk back and grab the yellow bar to climb in.'}]
};
const praise=['','Hello, driver.','It fits. Nothing else here will.','It started. Always a good sign.','They heard that in payroll.','Both directions. Show-off.',
  'You stopped on purpose!','Nobody was behind you. Lucky.','Up.','Down. That covers hydraulics.','Straight in. Did you practice?',
  'Heavier than it looks.','Delivered to the right postcode.','Gentle. The box is moved.','That is the forklift part.','Fresh air. Mostly diesel.','You walk like a manager.','That was company property.','Seat still warm.'];

/** What to tell the driver now. `style` is pads, hands, keys or touch. */
export function coach(s,style,left=false) {
  const name=steps[s.lesson],line=words[name];
  if(!line)return null;
  const [title,detail]=line,done=s.meter>=1;
  const seated=style==='keys'||style==='touch';
  const half=name==='steer'&&s.meter>=.5&&!done;
  return {
    step:seated?s.lesson-first+1:s.lesson,of:seated?parked-first+1:lessons,meter:s.meter,done,
    title:done?praise[s.lesson]:half?'Good. Now right':title,
    detail:done?'':(detail[style]??detail.pads).replaceAll('{near}',left?'left':'right').replaceAll('{far}',left?'right':'left').replaceAll('{climb}',left?'B':'Y')
  };
}

const special={4:'Crab steering: drive sideways',10:'Rocket. Read nothing into it'};
/** A control explains itself when a glove comes near it. */
export function explain(id,s) {
  switch(id) {
    case 1:return ['Steering wheel','Grab and turn. One hand or two.'];
    case 2:return ['Lift lever','Pull to raise. Push to lower.'];
    case 3:return ['Tilt lever','Pull to tip back. Push to tip forward.'];
    case 4:return ['Horn','Smack it.'];
    case 5:return ['Headlights','Press with a finger.'];
    case 6:return ['Drive lever','Push to go. Pull to reverse. Let go to stop.'];
    case 7:return ['Reach lever','Push to extend the forks.'];
    case 8:return ['Ignition',s.paused?'Grab the key and twist right.':'Twist left for a break and job tickets.'];
    case 9:return ['Floor sweeper',s.cleaning?'On. Clears debris under the truck.':'Off. Press to clear debris under the truck.'];
    case 10:return ['Special',special[s.vehicle]??'Hold it. Varies by truck. So does the outcome.'];
    case 11:return ['Fit the seat','Press it, hold your hands where a wheel feels right, and squeeze.'];
    case 13:return ['Safety bar',s.speed>.6||s.speed<-.6?'Stop the truck first.':'Lift it to climb out.'];
    case 14:return ['Seat handle','Hold it and push: up, down, closer, further.'];
    case 15:return ['Loose stock','Squeeze to pick it up. Swing and let go to throw.'];
    case 16:return ['Your truck','Grab the yellow bar to climb in.'];
    case 17:return ['New cargo','Pull it down. Another load, $150, no lecture.'];
    case 12:return ['Morale duck','Squeeze. Throw. It always comes back.'];
  }
  return null;
}
