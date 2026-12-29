export const CS = 4.0 // base cell size in world units (match old HTML)

// Vectors of a rhombohedral cell (a = b = c = CS, alpha = beta = gamma).
function rhombohedralVectors(alphaDeg) {
  const c = Math.cos(alphaDeg*Math.PI/180), sn = Math.sin(alphaDeg*Math.PI/180)
  const y = c*(1-c)/sn
  return [
    [CS,   0,     0],
    [CS*c, CS*sn, 0],
    [CS*c, CS*y,  CS*Math.sqrt(1-c*c-y*y)]
  ]
}

export const STRUCTS = {
  sc: {
    name:'Simple Cubic', label:'SC (cP)', color:0x4fc3f7,
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},{f:[0,1,0]},{f:[0,0,1]},
      {f:[1,1,0]},{f:[1,0,1]},{f:[0,1,1]},{f:[1,1,1]}
    ],
    bondRule:'sc',
    z:1, cn:6, apf:'52.4%', param:'a — all equal, 90°',
    examples:'Polonium (α-Po)',
    system:'sysCP',
    note:'Polonium is the only element with this structure at room temperature.'
  },
  bcc: {
    name:'BCC', label:'cI', color:0x42a5f5,
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},{f:[0,1,0]},{f:[0,0,1]},
      {f:[1,1,0]},{f:[1,0,1]},{f:[0,1,1]},{f:[1,1,1]},
      {f:[0.5,0.5,0.5]}
    ],
    bondRule:'bcc',
    z:2, cn:8, apf:'68.0%', param:'a — cube edge',
    examples:'Fe, Cr, W, Mo, V, Nb, Ta, Li, Na, K',
    system:'sysCI',
    note:'The atoms touch along the body diagonal ⟨111⟩: 4r = a√3.'
  },
  fcc: {
    name:'FCC', label:'cF', color:0x26c6da,
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},{f:[0,1,0]},{f:[0,0,1]},
      {f:[1,1,0]},{f:[1,0,1]},{f:[0,1,1]},{f:[1,1,1]},
      {f:[0.5,0.5,0]},{f:[0.5,0.5,1]},
      {f:[0.5,0,0.5]},{f:[0.5,1,0.5]},
      {f:[0,0.5,0.5]},{f:[1,0.5,0.5]}
    ],
    bondRule:'fcc',
    z:4, cn:12, apf:'74.0%', param:'a — cube edge',
    examples:'Al, Cu, Ni, Au, Ag, Pb, Pt, Ca',
    system:'sysCF',
    note:'The atoms touch along the face diagonal ⟨110⟩: 4r = a√2. Close-packed planes: {111}, stacked ABCABC.'
  },
  hcp: {
    name:'HCP', label:'hP2', color:0x66bb6a,
    // Primitive hexagonal cell: 8 corner atoms (layer A) and 1 inner atom
    // (layer B) at (1/3, 2/3, 1/2). With these vectors every nearest
    // neighbour is exactly CS away (ideal close packing). The hexagonal
    // prism (3 cells) is built from it by hexPrism() below.
    lv:[
      [CS,     0,          0      ],
      [-CS/2,  CS*0.8660,  0      ],
      [0,      0,          CS*1.633]
    ],
    atoms:[
      {f:[0,0,0],         c:0x66bb6a, lb:'A'},
      {f:[1,0,0],         c:0x66bb6a, lb:'A'},
      {f:[0,1,0],         c:0x66bb6a, lb:'A'},
      {f:[0,0,1],         c:0x66bb6a, lb:'A'},
      {f:[1,1,0],         c:0x66bb6a, lb:'A'},
      {f:[1,0,1],         c:0x66bb6a, lb:'A'},
      {f:[0,1,1],         c:0x66bb6a, lb:'A'},
      {f:[1,1,1],         c:0x66bb6a, lb:'A'},
      {f:[1/3, 2/3, 0.5], c:0x2e7d32, lb:'B'}
    ],
    bondRule:'hcp',
    z:2, cn:12, apf:'74.0%', param:'a=b, c/a=1.633 ideal',
    examples:'Mg, Ti, Zn, Co, Cd, Zr',
    system:'sysHP',
    note:'Close-packed planes (001), stacked ABAB. Same packing as FCC, different stacking.'
  },
  cscl: {
    name:'Cesium Chloride', label:'CsCl', color:0xffa726,
    atoms:[
      {f:[0,0,0],c:0xffa726,r:1.67,lb:'Cs⁺'},
      {f:[1,0,0],c:0xffa726,r:1.67,lb:'Cs⁺'},
      {f:[0,1,0],c:0xffa726,r:1.67,lb:'Cs⁺'},
      {f:[0,0,1],c:0xffa726,r:1.67,lb:'Cs⁺'},
      {f:[1,1,0],c:0xffa726,r:1.67,lb:'Cs⁺'},
      {f:[1,0,1],c:0xffa726,r:1.67,lb:'Cs⁺'},
      {f:[0,1,1],c:0xffa726,r:1.67,lb:'Cs⁺'},
      {f:[1,1,1],c:0xffa726,r:1.67,lb:'Cs⁺'},
      {f:[0.5,0.5,0.5],c:0xef5350,r:1.81,lb:'Cl⁻'},
    ],
    bondRule:'ionic',
    z:1, cn:'8 – 8', apf:'68.3%', param:'d(Cs–Cl) = a√3/2',
    rRatio:'r⁺/r⁻ = 0.92  →  0.732–1.000 range',
    examples:'CsCl, CsBr, CsI, TlCl, NH₄Cl (room T)',
    system:'sysCP',
    note:'Not a BCC lattice: the corner and the centre hold two different ions. The lattice is cubic P.'
  },
  nacl: {
    name:'Sodium Chloride', label:'NaCl', color:0xef5350,
    atoms:[
      {f:[0,0,0],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[1,0,0],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[0,1,0],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[0,0,1],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[1,1,0],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[1,0,1],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[0,1,1],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[1,1,1],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[0.5,0.5,0],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[0.5,0.5,1],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[0.5,0,0.5],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[0.5,1,0.5],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[0,0.5,0.5],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[1,0.5,0.5],c:0xef5350,r:1.81,lb:'Cl⁻'},
      {f:[0.5,0,0],c:0x42a5f5,r:1.02,lb:'Na⁺'},
      {f:[0.5,1,0],c:0x42a5f5,r:1.02,lb:'Na⁺'},
      {f:[0,0.5,0],c:0x42a5f5,r:1.02,lb:'Na⁺'},
      {f:[1,0.5,0],c:0x42a5f5,r:1.02,lb:'Na⁺'},
      {f:[0.5,0,1],c:0x42a5f5,r:1.02,lb:'Na⁺'},
      {f:[0.5,1,1],c:0x42a5f5,r:1.02,lb:'Na⁺'},
      {f:[0,0.5,1],c:0x42a5f5,r:1.02,lb:'Na⁺'},
      {f:[1,0.5,1],c:0x42a5f5,r:1.02,lb:'Na⁺'},
      {f:[0,0,0.5],c:0x42a5f5,r:1.02,lb:'Na⁺'},
      {f:[0,1,0.5],c:0x42a5f5,r:1.02,lb:'Na⁺'},
      {f:[1,1,0.5],c:0x42a5f5,r:1.02,lb:'Na⁺'},
      {f:[1,0,0.5],c:0x42a5f5,r:1.02,lb:'Na⁺'},
      {f:[0.5,0.5,0.5],c:0x42a5f5,r:1.02,lb:'Na⁺'},
    ],
    bondRule:'ionic',
    z:4, cn:'6 – 6', apf:'64.6%', param:'d(Na–Cl) = a/2',
    rRatio:'r⁺/r⁻ = 0.56  →  0.414–0.732 range',
    examples:'NaCl, KCl, MgO, FeO, NiO, LiF',
    system:'sysCF',
    note:'Cl⁻ forms an FCC lattice. Na⁺ fills all the octahedral sites: 12 edge centres and the cell centre.'
  },
  zns: {
    name:'Zinc Blende', label:'ZnS', color:0xab47bc,
    atoms:[
      {f:[0,0,0],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[1,0,0],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[0,1,0],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[0,0,1],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[1,1,0],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[1,0,1],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[0,1,1],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[1,1,1],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[0.5,0.5,0],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[0.5,0.5,1],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[0.5,0,0.5],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[0.5,1,0.5],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[0,0.5,0.5],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[1,0.5,0.5],c:0xffee58,r:1.84,lb:'S²⁻'},
      {f:[0.25,0.25,0.25],c:0xab47bc,r:0.74,lb:'Zn²⁺'},
      {f:[0.75,0.75,0.25],c:0xab47bc,r:0.74,lb:'Zn²⁺'},
      {f:[0.75,0.25,0.75],c:0xab47bc,r:0.74,lb:'Zn²⁺'},
      {f:[0.25,0.75,0.75],c:0xab47bc,r:0.74,lb:'Zn²⁺'}
    ],
    bondRule:'ionic',
    z:4, cn:'4 – 4', apf:'52.6%', param:'d(Zn–S) = a√3/4',
    rRatio:'r⁺/r⁻ = 0.40  →  0.225–0.414 range',
    examples:'ZnS, CuCl, GaAs, InP, CdTe',
    system:'sysCF',
    note:'S²⁻ forms an FCC lattice. Zn²⁺ fills 4 of the 8 tetrahedral sites.'
  },
  caf2: {
    name:'Fluorite', label:'CaF₂', color:0xffa726,
    atoms:[
      {f:[0,0,0],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[1,0,0],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[0,1,0],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[0,0,1],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[1,1,0],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[1,0,1],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[0,1,1],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[1,1,1],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[0.5,0.5,0],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[0.5,0.5,1],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[0.5,0,0.5],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[0.5,1,0.5],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[0,0.5,0.5],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[1,0.5,0.5],c:0xffa726,r:1.00,lb:'Ca²⁺'},
      {f:[0.25,0.25,0.25],c:0xef5350,r:1.33,lb:'F⁻'},
      {f:[0.75,0.75,0.25],c:0xef5350,r:1.33,lb:'F⁻'},
      {f:[0.75,0.25,0.75],c:0xef5350,r:1.33,lb:'F⁻'},
      {f:[0.25,0.75,0.75],c:0xef5350,r:1.33,lb:'F⁻'},
      {f:[0.75,0.75,0.75],c:0xef5350,r:1.33,lb:'F⁻'},
      {f:[0.25,0.25,0.75],c:0xef5350,r:1.33,lb:'F⁻'},
      {f:[0.25,0.75,0.25],c:0xef5350,r:1.33,lb:'F⁻'},
      {f:[0.75,0.25,0.25],c:0xef5350,r:1.33,lb:'F⁻'}
    ],
    bondRule:'ionic',
    z:4, cn:'8 (Ca) / 4 (F)', apf:'61.4%', param:'d(Ca–F) = a√3/4',
    rRatio:'r⁺/r⁻ = 0.75  →  0.732–1.000 range',
    examples:'CaF₂, SrF₂, BaF₂, UO₂',
    system:'sysCF',
    note:'Ca²⁺ forms an FCC lattice. F⁻ fills all 8 tetrahedral sites.'
  },
  diamond: {
    name:'Diamond', label:'C (diamond)', color:0x26c6da,
    atoms:[
      {f:[0,0,0],c:0x26c6da,r:0.77,lb:'C'},
      {f:[1,0,0],c:0x26c6da,r:0.77,lb:'C'},
      {f:[0,1,0],c:0x26c6da,r:0.77,lb:'C'},
      {f:[0,0,1],c:0x26c6da,r:0.77,lb:'C'},
      {f:[1,1,0],c:0x26c6da,r:0.77,lb:'C'},
      {f:[1,0,1],c:0x26c6da,r:0.77,lb:'C'},
      {f:[0,1,1],c:0x26c6da,r:0.77,lb:'C'},
      {f:[1,1,1],c:0x26c6da,r:0.77,lb:'C'},
      {f:[0.5,0.5,0],c:0x26c6da,r:0.77,lb:'C'},
      {f:[0.5,0.5,1],c:0x26c6da,r:0.77,lb:'C'},
      {f:[0.5,0,0.5],c:0x26c6da,r:0.77,lb:'C'},
      {f:[0.5,1,0.5],c:0x26c6da,r:0.77,lb:'C'},
      {f:[0,0.5,0.5],c:0x26c6da,r:0.77,lb:'C'},
      {f:[1,0.5,0.5],c:0x26c6da,r:0.77,lb:'C'},
      {f:[0.25,0.25,0.25],c:0x00838f,r:0.77,lb:'C'},
      {f:[0.75,0.75,0.25],c:0x00838f,r:0.77,lb:'C'},
      {f:[0.75,0.25,0.75],c:0x00838f,r:0.77,lb:'C'},
      {f:[0.25,0.75,0.75],c:0x00838f,r:0.77,lb:'C'}
    ],
    bondRule:'diamond',
    z:8, cn:4, apf:'34.0%', param:'d(C–C) = a√3/4 = 1.54 Å',
    examples:'Diamond (C), Si, Ge, α-Sn',
    system:'sysCF',
    note:'FCC lattice with 4 of the 8 tetrahedral sites also filled. Four sp³ bonds per atom, angle 109.47°.'
  },
  // ── Bravais lattices: one atom per lattice point, axis ratios chosen for the drawing ──
  tet_p: {
    name:'Tetragonal P', label:'tP', color:0x64b5f6,
    bravais:true, ax:1.0, ay:1.0, az:1.6,
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},{f:[0,1,0]},{f:[0,0,1]},
      {f:[1,1,0]},{f:[1,0,1]},{f:[0,1,1]},{f:[1,1,1]}
    ],
    bondRule:'metal',
    z:1, cn:4, apf:'~33%', param:'a=b, c≠a, α=β=γ=90°',
    examples:'Rutile (TiO₂), SnO₂',
    system:'sysTP',
    note:'Two equal axes and one different axis, the 4-fold axis c.'
  },
  tet_i: {
    name:'Tetragonal I', label:'tI', color:0x64b5f6,
    bravais:true, ax:1.0, ay:1.0, az:1.6,
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},{f:[0,1,0]},{f:[0,0,1]},
      {f:[1,1,0]},{f:[1,0,1]},{f:[0,1,1]},{f:[1,1,1]},
      {f:[0.5,0.5,0.5]}
    ],
    bondRule:'metal',
    z:2, cn:4, apf:'~65%', param:'a=b, c≠a, α=β=γ=90°',
    examples:'In, β-Sn, MoSi₂',
    system:'sysTI',
    note:'Tetragonal P with one more lattice point at the cell centre.'
  },
  ort_p: {
    name:'Orthorhombic P', label:'oP', color:0xa5d6a7,
    bravais:true, ax:1.0, ay:1.4, az:1.8,
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},{f:[0,1,0]},{f:[0,0,1]},
      {f:[1,1,0]},{f:[1,0,1]},{f:[0,1,1]},{f:[1,1,1]}
    ],
    bondRule:'metal',
    z:1, cn:2, apf:'~21%', param:'a≠b≠c, α=β=γ=90°',
    examples:'Olivine, BaSO₄, KNO₃',
    system:'sysOP',
    note:'Three different axes, all angles 90°.'
  },
  ort_i: {
    name:'Orthorhombic I', label:'oI', color:0xa5d6a7,
    bravais:true, ax:1.0, ay:1.4, az:1.8,
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},{f:[0,1,0]},{f:[0,0,1]},
      {f:[1,1,0]},{f:[1,0,1]},{f:[0,1,1]},{f:[1,1,1]},
      {f:[0.5,0.5,0.5]}
    ],
    bondRule:'metal',
    z:2, cn:2, apf:'~42%', param:'a≠b≠c, α=β=γ=90°',
    examples:'MoPt₂, SiS₂, CeCu₂',
    system:'sysOI',
    note:'Orthorhombic P with one more lattice point at the cell centre.'
  },
  ort_f: {
    name:'Orthorhombic F', label:'oF', color:0xa5d6a7,
    bravais:true, ax:1.0, ay:1.4, az:1.8,
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},{f:[0,1,0]},{f:[0,0,1]},
      {f:[1,1,0]},{f:[1,0,1]},{f:[0,1,1]},{f:[1,1,1]},
      {f:[0.5,0.5,0]},{f:[0.5,0.5,1]},
      {f:[0.5,0,0.5]},{f:[0.5,1,0.5]},
      {f:[0,0.5,0.5]},{f:[1,0.5,0.5]}
    ],
    bondRule:'metal',
    z:4, cn:4, apf:'~53%', param:'a≠b≠c, α=β=γ=90°',
    examples:'α-S (S₈), TiSi₂ (C54)',
    system:'sysOF',
    note:'Orthorhombic P with one more lattice point at the centre of each face.'
  },
  ort_c: {
    name:'Orthorhombic C', label:'oC', color:0xa5d6a7,
    bravais:true, ax:1.0, ay:1.4, az:1.8,
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},{f:[0,1,0]},{f:[0,0,1]},
      {f:[1,1,0]},{f:[1,0,1]},{f:[0,1,1]},{f:[1,1,1]},
      {f:[0.5,0.5,0]},{f:[0.5,0.5,1]}
    ],
    bondRule:'metal',
    z:2, cn:4, apf:'~26%', param:'a≠b≠c, α=β=γ=90°',
    examples:'α-Ga, CrB',
    system:'sysOC',
    note:'Orthorhombic P with one more lattice point at the centre of the two (001) faces.'
  },
  hex_p: {
    name:'Hexagonal P', label:'hP', color:0xffcc80,
    bravais:true,
    lv:[
      [CS,    0,       0   ],
      [-CS/2, CS*0.866, 0  ],
      [0,     0,       CS*1.633]
    ],
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},
      {f:[0,1,0]},{f:[1,1,0]},
      {f:[0,0,1]},{f:[1,0,1]},
      {f:[0,1,1]},{f:[1,1,1]}
    ],
    bondRule:'metal',
    z:1, cn:6, apf:'~37%', param:'a=b≠c, α=β=90°, γ=120°',
    examples:'Mg, Be, Zn (all hP2)',
    system:'sysHP',
    note:'The cell is a prism with a 120° angle. Three cells together form the hexagonal prism.'
  },
  rho_r: {
    name:'Trigonal R (Rhombohedral)', label:'hR', color:0xce93d8,
    bravais:true,
    // alpha = 75 deg. Not 60 deg: the primitive cell of the cubic F lattice is a
    // rhombohedron with alpha = 60 deg, so that angle would draw a cubic lattice.
    lv: rhombohedralVectors(75),
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},
      {f:[0,1,0]},{f:[0,0,1]},
      {f:[1,1,0]},{f:[1,0,1]},
      {f:[0,1,1]},{f:[1,1,1]}
    ],
    bondRule:'metal',
    z:1, cn:6, apf:'~57%', param:'a=b=c, α=β=γ≠90° (75° here)',
    examples:'Calcite (CaCO₃), Bi, As, Al₂O₃',
    system:'sysHR',
    note:'Three equal axes and three equal angles, different from 90°. With α = 60° the lattice would be cubic F.'
  },
  mon_p: {
    name:'Monoclinic P', label:'mP', color:0xef9a9a,
    bravais:true,
    lv:[
      [CS,        0,       0         ],
      [0,         CS*1.3,  0         ],
      [CS*1.6*(-0.342), 0, CS*1.6*0.940]
    ],
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},{f:[0,1,0]},{f:[0,0,1]},
      {f:[1,1,0]},{f:[1,0,1]},{f:[0,1,1]},{f:[1,1,1]}
    ],
    bondRule:'metal',
    z:1, cn:2, apf:'~27%', param:'a≠b≠c, α=γ=90°, β=110°',
    examples:'β-S, sucrose',
    system:'sysMP',
    note:'One angle, β, is different from 90°. The 2-fold axis is b.'
  },
  mon_c: {
    name:'Monoclinic C', label:'mC', color:0xef9a9a,
    bravais:true,
    lv:[
      [CS,        0,       0         ],
      [0,         CS*1.3,  0         ],
      [CS*1.6*(-0.342), 0, CS*1.6*0.940]
    ],
    atoms:[
      {f:[0,0,0]},{f:[1,0,0]},{f:[0,1,0]},{f:[0,0,1]},
      {f:[1,1,0]},{f:[1,0,1]},{f:[0,1,1]},{f:[1,1,1]},
      {f:[0.5,0.5,0]},{f:[0.5,0.5,1]}
    ],
    bondRule:'metal',
    z:2, cn:4, apf:'~30%', param:'a≠b≠c, α=γ=90°, β=110°',
    examples:'Gypsum, mica, orthoclase feldspar',
    system:'sysMC',
    note:'Monoclinic P with one more lattice point at the centre of the two (001) faces.'
  },
  tri_p: (() => {
    const a=CS, b=CS*1.2, c=CS*1.5
    const A=95*Math.PI/180, B=110*Math.PI/180, G=80*Math.PI/180
    const cosA=Math.cos(A), cosB=Math.cos(B), cosG=Math.cos(G), sinG=Math.sin(G)
    const a3x=c*cosB
    const a3y=c*(cosA-cosB*cosG)/sinG
    const a3z=c*Math.sqrt(Math.max(0,1-cosB*cosB-((cosA-cosB*cosG)/sinG)**2))
    return {
      name:'Triclinic P', label:'aP', color:0xff8a65,
      bravais:true,
      lv:[[a,0,0],[b*cosG,b*sinG,0],[a3x,a3y,a3z]],
      atoms:[
        {f:[0,0,0]},{f:[1,0,0]},{f:[0,1,0]},{f:[0,0,1]},
        {f:[1,1,0]},{f:[1,0,1]},{f:[0,1,1]},{f:[1,1,1]}
      ],
      bondRule:'metal',
      z:1, cn:2, apf:'~31%', param:'a≠b≠c, α=95°, β=110°, γ=80°',
      examples:'Plagioclase feldspar, kaolinite',
      system:'sysAP',
      note:'The lowest symmetry: three different axes and three different angles.'
    }
  })()
}

export const STRUCT_KEYS = Object.keys(STRUCTS)

// All structures whose lattice is geometrically cubic (a=b=c, 90° angles) —
// includes the diatomic/ionic cubic structures (cscl, nacl, zns, caf2,
// diamond), not just the three under the "Cubic" dropdown heading, since
// the grouping there is by name/composition rather than by lattice system.
export const CUBIC_STRUCT_KEYS = ['sc', 'bcc', 'fcc', 'cscl', 'nacl', 'zns', 'caf2', 'diamond']


// ── Geometry helpers (pure functions, checked by tests/science.test.mjs) ─────

export function latticeVectors(s) {
  return s.lv || [[CS*(s.ax||1),0,0], [0,CS*(s.ay||1),0], [0,0,CS*(s.az||1)]]
}

export function toCartesian(f, L) {
  return [0,1,2].map(i => f[0]*L[0][i] + f[1]*L[1][i] + f[2]*L[2][i])
}

// "1 : 1.4 : 1.8" for the cell that is drawn.
export function axisRatioText(s) {
  const len = latticeVectors(s).map(v => Math.hypot(...v))
  return len.map(x => String(Number((x/len[0]).toFixed(3)))).join(' : ')
}

// One representative of each atom of the cell (coordinates in [0, 1)).
export function basisAtoms(s) {
  const out = []
  s.atoms.forEach(a => {
    const f = a.f.map(x => { const y = ((x%1)+1)%1; return y > 1-1e-6 ? 0 : y })
    if (!out.some(b => b.f.every((x,i) => Math.abs(x-f[i]) < 1e-6))) out.push({ ...a, f })
  })
  return out
}

// Shortest distance between two atoms, periodic images included.
export function nearestDistance(s) {
  const L = latticeVectors(s), B = basisAtoms(s)
  let min = Infinity
  B.forEach(p => B.forEach(q => {
    for (let i=-2; i<=2; i++) for (let j=-2; j<=2; j++) for (let k=-2; k<=2; k++) {
      const d = Math.hypot(...toCartesian([q.f[0]+i-p.f[0], q.f[1]+j-p.f[1], q.f[2]+k-p.f[2]], L))
      if (d > 1e-6 && d < min) min = d
    }
  }))
  return min
}

// Sphere radius of each drawn atom in space-fill mode. One species: half the
// shortest distance. Ionic crystals: the real radius ratio is kept and scaled so
// that cation and anion touch.
export function spaceFillRadii(s) {
  const d = nearestDistance(s)
  if (s.bondRule === 'ionic') {
    const sum = [...new Set(s.atoms.map(a => a.r))].reduce((x,y) => x+y, 0)
    return s.atoms.map(a => a.r*d/sum)
  }
  return s.atoms.map(() => d/2)
}

// Hexagonal prism = 3 primitive cells around one c axis. Coordinates are in the
// primitive basis, with the axis of the prism at (0, 0).
export const HEX_PRISM_KEYS = ['hex_p', 'hcp']
export const HEX_CORNERS = [[1,0],[1,1],[0,1],[-1,0],[-1,-1],[0,-1]]
export function hexPrism(s) {
  const atoms = []
  const colour = lb => s.atoms.find(a => a.lb === lb)?.c
  ;[0,1].forEach(z => [[0,0], ...HEX_CORNERS].forEach(([x,y]) => atoms.push({ f:[x,y,z], c:colour('A'), lb:s.atoms[0].lb })))
  if (s.atoms.some(a => a.lb === 'B')) {
    [[1/3,2/3],[1/3,-1/3],[-2/3,-1/3]].forEach(([x,y]) => atoms.push({ f:[x,y,0.5], c:colour('B'), lb:'B' }))
  }
  return atoms
}
