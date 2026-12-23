/**
 * Verified room labels for the GEC Sheikhpura Academic Building, keyed by wing.
 *
 * Sources: Office Order GEC/SHK/2026/907 (HOD & departmental office allocations)
 * and the walkthrough room directory (stairwells S1-S5, "front" = main-gate side,
 * B = boundary-wall/left wing, C = back wing, D = auditorium/right wing).
 *
 * Ordering: front wings run outward from S1 (FrontLeft S1->S2, FrontRight S1->S5);
 * B and D run front to back (B S2->S3, D S5->S4); C runs left to right (S3->S4).
 * Labels use only verified room numbers/names; no personal names are included.
 * Labels without a number are spaces whose room number was not recorded in the
 * sources. Bare numbers are verified room numbers whose function was not legible.
 */
export const rooms: Record<string, string[]> = {
  GFrontLeft: [
    // Order outward from S1 (reverse of the S2->S1 walkthrough order).
    // Room number for T & P / T.P.O. is partly covered by a sticker in video; digit omitted.
    "T & P / T.P.O.",
    "Faculty Room",
    "017 · Survey and Geomatics Lab", // painted wording in video: Surveying Laboratory
    "018 · Lab",
  ],
  GFrontRight: [
    // Order outward from S1 toward S5. Room 004 (between Beltron and 003) had an
    // illegible label, so it is omitted. Near-S5 facilities appended at the outer end.
    "Beltron Office",
    "003 · Examination Cell",
    "014 · Conference Hall",
    "Principal Office",
    "Female Washroom", // near S5
    "Gents Washroom", // near S5
  ],
  GB: [
    // Front to back, S2 -> S3. Room 009 had an illegible paper sign and is omitted.
    "Gents Washroom", // near S2
    "Classroom", // near S2; label seen in video as CLASS ROOM
    "Cafeteria On Wheels", // near S3, banner behind grill gate
  ],
  GC: [
    // Left to right, S3 -> S4. Room 019 (near S3) showed an unreadable notice and is omitted.
    // Room 022 carried a staff name on the door; name omitted and role label taken from
    // the walkthrough poster ("022 Faculty"). Central C has the reception desk, back exit
    // grill gate and APJ Kalam porch, none of which carry a room number.
    "020 · Sick Room / First-Aid Room", // near S3
    "022 · Faculty Room", // near S3; label from walkthrough poster, personal name withheld
    "013 · Library", // near S4
  ],
  GD: [
    // Front to back, S5 -> S4.
    // 024 has a paper sign reading Girl's Common Room while old paint reads TRANSPORTATION LAB.
    "024 · Girl's Common Room",
    "023 · Quality Control (QC) / Material Testing & Evaluation Lab",
  ],
  "1FrontLeft": [
    // Order outward from S1, S1 -> S2.
    // 105 old paint reads CSE CLASS ROOM; 123 old paper reads START-UP CELL (both outdated).
    "104 · First Year Classroom",
    "105 · First Year Classroom",
    "106 · Mechatronics Engineering Classroom",
    "123 · First Year Classroom",
    "124 · First Year Classroom",
    "125 · First Year Classroom",
    "126 · First Year Classroom",
  ],
  "1FrontRight": [
    // Order outward from S1, S1 -> S5 (reverse of the S5->S1 walkthrough order).
    // Heat Transfer Lab is seen in v03 without a confirmed room number.
    "Heat Transfer Lab",
    "122 · Mechanical Lab",
    "120 · Engineering Mechanics Lab",
    "103 · Mechanical Engineering Classroom",
    "102 · Mechanical Engineering Classroom",
    "101 · Mechanical Engineering Classroom",
    "Female Washroom", // at the S5 landing
  ],
  "1B": [
    // Front to back, S2 -> S3.
    "107 · CSE Classroom",
  ],
  "1C": [
    // Left to right, S3 -> S4, following the walkthrough corridor sequence, with the
    // Civil labs 112-115 grouped after 131 as reported.
    // The exact door order of 127/129/130/132/133-136 was not individually confirmed
    // on site (report open check); Design of Steel Structure Lab is among 112-115
    // but the exact room was not identified, so no specific door is assigned that name.
    "109 · Computer Lab 02 (CSE)",
    "111 · CAD Lab (Civil)",
    "131 · Civil Engineering Classroom",
    "112 · Civil Engineering Lab",
    "113 · Civil Engineering Classroom",
    "114 · Civil Engineering Lab",
    "115 · Civil Engineering Lab",
    "127 · Civil Engineering Department Office", // Order 907
    "129 · Pantry", // original-plan utility room
    "130 · HOD Civil Engineering", // Order 907
    "132 · Civil Engineering Classroom",
    "133 · HOD Mechanical Engineering", // Order 907
    "134 · HOD Applied Science & Humanities", // Order 907
    "135 · HOD Computer Science & Engineering", // Order 907
    "136 · Computer Science & Engineering Department Office", // Order 907
  ],
  "1D": [
    // Front to back, S5 -> S4 (reverse of the S4->S5 walkthrough order:
    // Physics Lab then CSE Classroom 118). 118 number is from Order 907 CSE classroom list.
    "118 · CSE Classroom",
    "Physics Lab",
  ],
  "2FrontLeft": [
    // Order outward from S1, S1 -> S2.
    // Electrical Machine Lab is seen in v10 without a confirmed room number.
    "202 · EE Classroom",
    "203 · EE Classroom",
    "204 · EE Classroom",
    "224 · EE Lab",
    "Electrical Machine Lab",
    "225 · Electrical Circuit Analysis Lab",
    "226 · EE Lab",
    "227 · EE Project Lab",
  ],
  "2FrontRight": [
    // Order outward from S1, S1 -> S5 (reverse of the S5->S1 walkthrough order:
    // 220, 221, EE CLASS ROOM, 222, 223).
    // 220 is an EE Lab per Order 907; its painted name (Power System Lab?) was not
    // confirmed, so only the verified department lab label is used.
    // The EE Classroom between 221 and 222 had no room number recorded.
    "223 · Control System Lab",
    "222 · Basic Electrical Engineering Lab",
    "EE Classroom", // between 222 and 221; room number not recorded
    "221 · Power Electronics Lab",
    "220 · EE Lab",
    "Washrooms", // near S5
  ],
  "2B": ["205", "206 · e-Yantra Lab"],
  "2C": [
    "207 · Mechatronics Engineering Department Office / Faculty Cabins", // Order 907; also 4 faculty cabins
    "228 · Electronics & Communication Engineering Department Office", // Order 907
    "229 · Pantry", // original-plan utility room; exact position not zoomed
    "230 · HOD Electronics & Communication Engineering", // Order 907
    "208",
    "209 · ECE Lab", // old paint CSE Class Room / old paper 216 Drawing Hall (outdated)
    "210 · ECE Lab",
    "211 · ECE Lab",
    "232 · ECE Classroom",
    "231 · ECE Classroom",
    "212 · DSP Lab",
    "233 · HOD Mechatronics Engineering", // Order 907
    "213 · ECE Lab",
    "234 · Applied Science & Humanities Department Office", // Order 907
    "235 · Store", // original-plan utility room
    "214 · Microprocessor Lab",
    "236 · Mechanical Engineering Department Office", // Order 907 (dept. office on 2F)
    "215 · Electrical Engineering Department Office", // Order 907
    "216 · HOD Electrical Engineering", // Order 907
    "237",
    "217 · ECE Project Lab",
  ],
  "2D": ["219 · ECE Lab", "218 · Basic Electronics Lab"],
};
