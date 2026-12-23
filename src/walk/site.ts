import {interiors} from "./interiors";
import { roadY } from "./levels";
import { Plan } from "./plan";
import { fields } from "./zones/fields";
import { fixtures } from "./zones/fixtures";
import { academic } from "./academic";

import { courts } from "./zones/courts";
import { fence, roads, pond } from "./zones/grounds";
import { homes } from "./zones/residences";
import { landscape } from "./zones/landscape";
export function layout() {
  const core = new Plan(),
    outer = new Plan(),
    trees = new Plan();
  const k = core.kit(),
    ext = outer.kit(0, roadY);
  k.box("#709352", 0, roadY - 0.18, -62, 890, 0.25, 890, "earth");
  k.solid(0, roadY - 0.51, -62, 610, 1, 610);
  academic(k);
  courts(k);
  fixtures(k);
  const drive = core.kit(0, roadY);
  drive.box("#b87c64", 0, -0.037, 0, 86, 0.06, 58, "paver");
  drive.box("#bc836b", 0, -0.035, 37, 52, 0.06, 18, "paver");
  for (const x of [15, 20, -22]) drive.solid(x, 0.72, 28, 2, 1.44, 4.2);
  drive.solid(-16.3, 0.5, 27.3, 5.65, 1, 2);
  for (const z of [66, 72.3]) drive.solid(-5.52, 1.7, z, 4, 3.4, 6.3);
  fence(drive);
  roads(drive);
  homes(ext);
  pond(ext);
  fields(ext);
  interiors(outer);
  landscape(trees.kit(0, roadY));
  return {
    core,
    outer,
    trees,
    solids: [...core.solids, ...outer.solids, ...trees.solids],
  };
}
