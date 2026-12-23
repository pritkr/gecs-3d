import * as THREE from 'three';
import { buildCampus } from './campus';
import { buildHostel } from './hostel';
import { buildFacultyGate, buildGirlsGate } from './residentialGates';
import { buildGirlsHostel } from './girlsHostel';
import { buildGirlsCourtyard } from './girlsCourtyard';
import { buildFaculty } from './faculty';
import { buildField } from './field';
import { buildLab } from './lab';
import { buildPond } from './pond';
import { buildGate } from './gate';
import { buildHousing } from './housing';
import { buildHall } from './hall';
import { buildSikandar } from './sikandar';
import { buildTapri } from './tapri';
import { buildParadise } from './paradise';
import { buildCollegeGround, COLLEGE_PLACEMENTS } from './collegeGround.ts';

type UpdateCallback = (timeSeconds: number) => void;
type BuilderReturn = void | UpdateCallback;

function registerUpdater(list: UpdateCallback[], result: BuilderReturn): void {
  if (typeof result === 'function') {
    list.push(result);
  }
}

function createPlacedGroup(
  parent: THREE.Group,
  placement: { readonly name: string; readonly x: number; readonly z: number; readonly yaw: number },
  collegeId?: 'admin' | 'boys1' | 'boys2' | 'girls' | 'faculty' | 'field' | 'lab' | 'pond' | 'hall' | 'tapri' | 'sikandar',
  scale?: readonly [number, number, number],
): THREE.Group {
  const group = new THREE.Group();
  group.name = `college-${placement.name}`;
  if (collegeId) {
    group.userData.collegeId = collegeId;
  }
  group.position.set(placement.x, 0, placement.z);
  group.rotation.y = placement.yaw;
  if (scale) {
    group.scale.set(scale[0], scale[1], scale[2]);
  }
  parent.add(group);
  return group;
}

/**
 * Builds the full Government Engineering College, Sheikhpura campus mode
 * matching the real satellite layout (gecsat.png / earth2.png).
 *
 * Each interactive sub-building receives a positioned group with
 * `userData.collegeId` set (`admin`, `boys1`, `boys2`, `girls`, `faculty`,
 * `field`, `lab`, `pond`, `hall`, `tapri`, `sikandar`). Additional context buildings
 * (`gate`, `housing`) are placed without `collegeId`.
 */
export function buildCollege(parent: THREE.Group): (timeSeconds: number) => void {
  const root = new THREE.Group();
  root.name = 'gec-sheikhpura-college';
  parent.add(root);

  const updaters: UpdateCallback[] = [];

  // 1. Real satellite polygonal ground, pale concrete road loop, perimeter
  //    compound wall, sparse trees & patchwork farmland blending to warm sage horizon.
  buildCollegeGround(root);

  // 2. Main academic/admin block (existing campus landmark scaled to satellite footprint,
  //    front facing west-southwest directly toward the main gate).
  const adminGroup = createPlacedGroup(root, COLLEGE_PLACEMENTS.admin, 'admin', [1.60, 1.25, 1.20]);
  registerUpdater(updaters, buildCampus(adminGroup));

  // 3. Three hostel blocks (19x16 each)
  const boys1Group = createPlacedGroup(root, COLLEGE_PLACEMENTS.boys1, 'boys1');
  registerUpdater(updaters, buildHostel(boys1Group, 'boys1'));

  const boys2Group = createPlacedGroup(root, COLLEGE_PLACEMENTS.boys2, 'boys2');
  registerUpdater(updaters, buildHostel(boys2Group, 'boys2'));

  const girlsGroup = createPlacedGroup(root, COLLEGE_PLACEMENTS.girls, 'girls');
  buildGirlsHostel(girlsGroup);
  buildGirlsGate(girlsGroup);
  registerUpdater(updaters, buildGirlsCourtyard(girlsGroup));

  // 4. Faculty tower (12x14, nudged gently north to -29.2 for clean pond walkway clearance)
  const facultyGroup = createPlacedGroup(root, COLLEGE_PLACEMENTS.faculty, 'faculty');
  registerUpdater(updaters, buildFaculty(facultyGroup));
  buildFacultyGate(facultyGroup);

  // 5. Volleyball court / open ground (16x28)
  const fieldGroup = createPlacedGroup(root, COLLEGE_PLACEMENTS.field, 'field');
  registerUpdater(updaters, buildField(fieldGroup));

  // 6. Workshop / Lab (18x10)
  const labGroup = createPlacedGroup(root, COLLEGE_PLACEMENTS.lab, 'lab');
  registerUpdater(updaters, buildLab(labGroup));

  // 7. Campus Pond (23x22)
  const pondGroup = createPlacedGroup(root, COLLEGE_PLACEMENTS.pond, 'pond');
  registerUpdater(updaters, buildPond(pondGroup));

  // 8. Auditorium / Hall (10x15, interactive)
  const hallGroup = createPlacedGroup(root, COLLEGE_PLACEMENTS.hall, 'hall');
  registerUpdater(updaters, buildHall(hallGroup));

  // 9. Roadside chai tapri outside main gate beside the approach road (6x4, interactive)
  const tapriGroup = createPlacedGroup(root, COLLEGE_PLACEMENTS.tapri, 'tapri');
  registerUpdater(updaters, buildTapri(tapriGroup));

  // 10. Sikandar photocopy shop
  buildSikandar(createPlacedGroup(root, COLLEGE_PLACEMENTS.sikandar, 'sikandar'));

  // 11. Additional non-interactive context buildings (no collegeId)
  const gateGroup = createPlacedGroup(root, COLLEGE_PLACEMENTS.gate);
  registerUpdater(updaters, buildGate(gateGroup));

  const housingGroup = createPlacedGroup(root, COLLEGE_PLACEMENTS.housing);
  registerUpdater(updaters, buildHousing(housingGroup));

  // 12. Heavenly golden-hour paradise accents: pond lotuses, floating brass diyas,
  //     warm brass bollards, soaring white doves, golden sun-motes, falling petals & sunbeams.
  registerUpdater(updaters, buildParadise(root));

  return (timeSeconds: number) => {
    const time = Number.isFinite(timeSeconds) ? timeSeconds : 0;
    for (let i = 0, count = updaters.length; i < count; i++) {
      updaters[i]!(time);
    }
  };
}
