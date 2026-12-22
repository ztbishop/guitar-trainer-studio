// Stored choices are shared by the grader, device profiles and named presets.
const limits=Object.freeze({off:0,one:1,two:2,three:3,four:4,five:5});
export const validHeldNoteTolerance=value=>typeof value==='string' && Object.hasOwn(limits,value);
export const heldNoteLimit=value=>validHeldNoteTolerance(value)?limits[value]:1;
