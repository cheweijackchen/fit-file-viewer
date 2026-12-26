
export const MountainCategory = {
  YushanGroup: '玉山群峰',
  XueshanGroup: '雪山群峰',
  Wuling4: '武陵四秀',
  DabaGroup: '大霸尖山群',
  HehuanGroup: '合歡群峰',
  QilaiGroup: '奇萊群峰',
  NenggaoGroup: '能高安東軍',
  North1: '北一段',
  North2: '北二段',
  South1: '南一段',
  South2: '南二段',
  South3: '南三段',
  Zhongheng4Spicy: '中橫四辣',
  Nanheng3: '南橫三星',
  MaboTraverse: '馬博橫斷',
  XinkangTraverse: '新康橫斷',
  GanzhuowanGroup: '干卓萬群峰',
  HolyRidge: '聖稜線',
  JundaXiluanda: '郡大山西巒大山',
  QilaiEastRidge: '奇萊東稜',
  QicaiLake: '七彩湖',
  Beidawu: '北大武山',
  Other: '其他'
} as const

export type MountainCategory = typeof MountainCategory[keyof typeof MountainCategory]

export interface Coordinate {
  readonly lat: number; // 緯度 (WGS84)
  readonly lng: number; // 經度 (WGS84)
}

export interface MountainPeak {
  readonly rank: number;
  readonly name: string;
  readonly elevation: number;
  readonly category: MountainCategory;
  readonly coordinate: Coordinate;
}

/** Summit coordinates: © OpenStreetMap contributors (ODbL), https://www.openstreetmap.org/copyright */
export const Taiwan100MountainPeak = {
  P001: {
    rank: 1,
    name: '玉山',
    elevation: 3952,
    category: MountainCategory.YushanGroup,
    coordinate: {
      lat: 23.46999,
      lng: 120.95727
    }
  },
  P002: {
    rank: 2,
    name: '雪山',
    elevation: 3886,
    category: MountainCategory.XueshanGroup,
    coordinate: {
      lat: 24.3834,
      lng: 121.2318
    }
  },
  P003: {
    rank: 3,
    name: '玉山東峰',
    elevation: 3869,
    category: MountainCategory.YushanGroup,
    coordinate: {
      lat: 23.47074,
      lng: 120.96519
    }
  },
  P004: {
    rank: 4,
    name: '玉山北峰',
    elevation: 3858,
    category: MountainCategory.YushanGroup,
    coordinate: {
      lat: 23.48757,
      lng: 120.9595
    }
  },
  P005: {
    rank: 5,
    name: '玉山南峰',
    elevation: 3844,
    category: MountainCategory.YushanGroup,
    coordinate: {
      lat: 23.44659,
      lng: 120.95895
    }
  },
  P006: {
    rank: 6,
    name: '秀姑巒山',
    elevation: 3805,
    category: MountainCategory.South2,
    coordinate: {
      lat: 23.49685,
      lng: 121.05746
    }
  },
  P007: {
    rank: 7,
    name: '馬博拉斯山',
    elevation: 3785,
    category: MountainCategory.MaboTraverse,
    coordinate: {
      lat: 23.5204,
      lng: 121.06711
    }
  },
  P008: {
    rank: 8,
    name: '南湖大山',
    elevation: 3742,
    category: MountainCategory.North1,
    coordinate: {
      lat: 24.36181,
      lng: 121.43938
    }
  },
  P009: {
    rank: 9,
    name: '東小南山',
    elevation: 3709,
    category: MountainCategory.YushanGroup,
    coordinate: {
      lat: 23.4391,
      lng: 120.96335
    }
  },
  P010: {
    rank: 10,
    name: '中央尖山',
    elevation: 3705,
    category: MountainCategory.North1,
    coordinate: {
      lat: 24.31022,
      lng: 121.41627
    }
  },
  P011: {
    rank: 11,
    name: '雪山北峰',
    elevation: 3703,
    category: MountainCategory.XueshanGroup,
    coordinate: {
      lat: 24.41471,
      lng: 121.2404
    }
  },
  P012: {
    rank: 12,
    name: '關山',
    elevation: 3668,
    category: MountainCategory.South1,
    coordinate: {
      lat: 23.22818,
      lng: 120.91174
    }
  },
  P013: {
    rank: 13,
    name: '大水窟山',
    elevation: 3642,
    category: MountainCategory.South2,
    coordinate: {
      lat: 23.47398,
      lng: 121.03848
    }
  },
  P014: {
    rank: 14,
    name: '南湖大山東峰',
    elevation: 3632,
    category: MountainCategory.North1,
    coordinate: {
      lat: 24.36559,
      lng: 121.45085
    }
  },
  P015: {
    rank: 15,
    name: '東郡大山',
    elevation: 3619,
    category: MountainCategory.South3,
    coordinate: {
      lat: 23.62681,
      lng: 121.09187
    }
  },
  P016: {
    rank: 16,
    name: '奇萊主山北峰',
    elevation: 3607,
    category: MountainCategory.QilaiGroup,
    coordinate: {
      lat: 24.11834,
      lng: 121.33455
    }
  },
  P017: {
    rank: 17,
    name: '向陽山',
    elevation: 3603,
    category: MountainCategory.South2,
    coordinate: {
      lat: 23.28436,
      lng: 120.99245
    }
  },
  P018: {
    rank: 18,
    name: '大劍山',
    elevation: 3594,
    category: MountainCategory.XueshanGroup,
    coordinate: {
      lat: 24.34093,
      lng: 121.2005
    }
  },
  P019: {
    rank: 19,
    name: '雲峰',
    elevation: 3564,
    category: MountainCategory.South2,
    coordinate: {
      lat: 23.35373,
      lng: 120.97579
    }
  },
  P020: {
    rank: 20,
    name: '奇萊主山',
    elevation: 3560,
    category: MountainCategory.QilaiGroup,
    coordinate: {
      lat: 24.08646,
      lng: 121.32326
    }
  },
  P021: {
    rank: 21,
    name: '馬利加南山',
    elevation: 3546,
    category: MountainCategory.MaboTraverse,
    coordinate: {
      lat: 23.52157,
      lng: 121.11717
    }
  },
  P022: {
    rank: 22,
    name: '南湖北山',
    elevation: 3536,
    category: MountainCategory.North1,
    coordinate: {
      lat: 24.38367,
      lng: 121.43726
    }
  },
  P023: {
    rank: 23,
    name: '大雪山',
    elevation: 3530,
    category: MountainCategory.XueshanGroup,
    coordinate: {
      lat: 24.33078,
      lng: 121.12119
    }
  },
  P024: {
    rank: 24,
    name: '品田山',
    elevation: 3524,
    category: MountainCategory.Wuling4,
    coordinate: {
      lat: 24.4283,
      lng: 121.26677
    }
  },
  P025: {
    rank: 25,
    name: '玉山西峰',
    elevation: 3518,
    category: MountainCategory.YushanGroup,
    coordinate: {
      lat: 23.47187,
      lng: 120.93373
    }
  },
  P026: {
    rank: 26,
    name: '頭鷹山',
    elevation: 3510,
    category: MountainCategory.XueshanGroup,
    coordinate: {
      lat: 24.35963,
      lng: 121.14072
    }
  },
  P027: {
    rank: 27,
    name: '三叉山',
    elevation: 3496,
    category: MountainCategory.South2,
    coordinate: {
      lat: 23.29719,
      lng: 121.02866
    }
  },
  P028: {
    rank: 28,
    name: '大霸尖山',
    elevation: 3492,
    category: MountainCategory.DabaGroup,
    coordinate: {
      lat: 24.45774,
      lng: 121.258
    }
  },
  P029: {
    rank: 29,
    name: '南湖大山南峰',
    elevation: 3475,
    category: MountainCategory.North1,
    coordinate: {
      lat: 24.3477,
      lng: 121.43476
    }
  },
  P030: {
    rank: 30,
    name: '東巒大山',
    elevation: 3468,
    category: MountainCategory.South3,
    coordinate: {
      lat: 23.64865,
      lng: 121.08157
    }
  },
  P031: {
    rank: 31,
    name: '無明山',
    elevation: 3451,
    category: MountainCategory.North2,
    coordinate: {
      lat: 24.25536,
      lng: 121.38471
    }
  },
  P032: {
    rank: 32,
    name: '巴巴山',
    elevation: 3449,
    category: MountainCategory.North1,
    coordinate: {
      lat: 24.34239,
      lng: 121.43783
    }
  },
  P033: {
    rank: 33,
    name: '馬西山',
    elevation: 3443,
    category: MountainCategory.MaboTraverse,
    coordinate: {
      lat: 23.48373,
      lng: 121.17397
    }
  },
  P034: {
    rank: 34,
    name: '合歡山北峰',
    elevation: 3422,
    category: MountainCategory.HehuanGroup,
    coordinate: {
      lat: 24.18151,
      lng: 121.28159
    }
  },
  P035: {
    rank: 35,
    name: '合歡山東峰',
    elevation: 3421,
    category: MountainCategory.HehuanGroup,
    coordinate: {
      lat: 24.13567,
      lng: 121.28111
    }
  },
  P036: {
    rank: 36,
    name: '小霸尖山',
    elevation: 3418,
    category: MountainCategory.DabaGroup,
    coordinate: {
      lat: 24.4556,
      lng: 121.25212
    }
  },
  P037: {
    rank: 37,
    name: '合歡山主峰',
    elevation: 3417,
    category: MountainCategory.HehuanGroup,
    coordinate: {
      lat: 24.14261,
      lng: 121.2712
    }
  },
  P038: {
    rank: 38,
    name: '南玉山',
    elevation: 3383,
    category: MountainCategory.YushanGroup,
    coordinate: {
      lat: 23.42924,
      lng: 120.92494
    }
  },
  P039: {
    rank: 39,
    name: '畢祿山',
    elevation: 3371,
    category: MountainCategory.Zhongheng4Spicy,
    coordinate: {
      lat: 24.21358,
      lng: 121.34719
    }
  },
  P040: {
    rank: 40,
    name: '卓社大山',
    elevation: 3369,
    category: MountainCategory.GanzhuowanGroup,
    coordinate: {
      lat: 23.83453,
      lng: 121.11585
    }
  },
  P041: {
    rank: 41,
    name: '奇萊南峰',
    elevation: 3358,
    category: MountainCategory.QilaiGroup,
    coordinate: {
      lat: 24.0613,
      lng: 121.27997
    }
  },
  P042: {
    rank: 42,
    name: '南雙頭山',
    elevation: 3356,
    category: MountainCategory.South2,
    coordinate: {
      lat: 23.34589,
      lng: 121.01058
    }
  },
  P043: {
    rank: 43,
    name: '能高南峰',
    elevation: 3349,
    category: MountainCategory.NenggaoGroup,
    coordinate: {
      lat: 23.96537,
      lng: 121.27811
    }
  },
  P044: {
    rank: 44,
    name: '志佳陽大山',
    elevation: 3345,
    category: MountainCategory.XueshanGroup,
    coordinate: {
      lat: 24.35997,
      lng: 121.24815
    }
  },
  P045: {
    rank: 45,
    name: '白姑大山',
    elevation: 3342,
    category: MountainCategory.Zhongheng4Spicy,
    coordinate: {
      lat: 24.20268,
      lng: 121.10896
    }
  },
  P046: {
    rank: 46,
    name: '八通關山',
    elevation: 3335,
    category: MountainCategory.South2,
    coordinate: {
      lat: 23.4902,
      lng: 121.0096
    }
  },
  P047: {
    rank: 47,
    name: '新康山',
    elevation: 3331,
    category: MountainCategory.XinkangTraverse,
    coordinate: {
      lat: 23.31659,
      lng: 121.12762
    }
  },
  P048: {
    rank: 48,
    name: '桃山',
    elevation: 3325,
    category: MountainCategory.Wuling4,
    coordinate: {
      lat: 24.43264,
      lng: 121.30489
    }
  },
  P049: {
    rank: 49,
    name: '丹大山',
    elevation: 3325,
    category: MountainCategory.South3,
    coordinate: {
      lat: 23.6004,
      lng: 121.21344
    }
  },
  P050: {
    rank: 50,
    name: '佳陽山',
    elevation: 3314,
    category: MountainCategory.XueshanGroup,
    coordinate: {
      lat: 24.30663,
      lng: 121.188
    }
  },
  P051: {
    rank: 51,
    name: '火石山',
    elevation: 3310,
    category: MountainCategory.XueshanGroup,
    coordinate: {
      lat: 24.38194,
      lng: 121.17512
    }
  },
  P052: {
    rank: 52,
    name: '池有山',
    elevation: 3303,
    category: MountainCategory.Wuling4,
    coordinate: {
      lat: 24.4311,
      lng: 121.28815
    }
  },
  P053: {
    rank: 53,
    name: '伊澤山',
    elevation: 3297,
    category: MountainCategory.DabaGroup,
    coordinate: {
      lat: 24.46998,
      lng: 121.24361
    }
  },
  P054: {
    rank: 54,
    name: '卑南主山',
    elevation: 3295,
    category: MountainCategory.South1,
    coordinate: {
      lat: 23.05115,
      lng: 120.87418
    }
  },
  P055: {
    rank: 55,
    name: '干卓萬山',
    elevation: 3284,
    category: MountainCategory.GanzhuowanGroup,
    coordinate: {
      lat: 23.87605,
      lng: 121.13896
    }
  },
  P056: {
    rank: 56,
    name: '太魯閣大山',
    elevation: 3283,
    category: MountainCategory.QilaiGroup,
    coordinate: {
      lat: 24.07907,
      lng: 121.421
    }
  },
  P057: {
    rank: 57,
    name: '轆轆山',
    elevation: 3279,
    category: MountainCategory.South2,
    coordinate: {
      lat: 23.39136,
      lng: 120.99808
    }
  },
  P058: {
    rank: 58,
    name: '喀西帕南山',
    elevation: 3276,
    category: MountainCategory.MaboTraverse,
    coordinate: {
      lat: 23.46321,
      lng: 121.19261
    }
  },
  P059: {
    rank: 59,
    name: '內嶺爾山',
    elevation: 3275,
    category: MountainCategory.South3,
    coordinate: {
      lat: 23.57928,
      lng: 121.19604
    }
  },
  P060: {
    rank: 60,
    name: '鈴鳴山',
    elevation: 3272,
    category: MountainCategory.North2,
    coordinate: {
      lat: 24.24437,
      lng: 121.35166
    }
  },
  P061: {
    rank: 61,
    name: '郡大山',
    elevation: 3265,
    category: MountainCategory.Other,
    coordinate: {
      lat: 23.57733,
      lng: 120.96252
    }
  },
  P062: {
    rank: 62,
    name: '能高山',
    elevation: 3262,
    category: MountainCategory.NenggaoGroup,
    coordinate: {
      lat: 23.99232,
      lng: 121.26024
    }
  },
  P063: {
    rank: 63,
    name: '火山',
    elevation: 3258,
    category: MountainCategory.GanzhuowanGroup,
    coordinate: {
      lat: 23.85188,
      lng: 121.18551
    }
  },
  P064: {
    rank: 64,
    name: '劍山',
    elevation: 3253,
    category: MountainCategory.XueshanGroup,
    coordinate: {
      lat: 24.29549,
      lng: 121.17032
    }
  },
  P065: {
    rank: 65,
    name: '屏風山',
    elevation: 3250,
    category: MountainCategory.Zhongheng4Spicy,
    coordinate: {
      lat: 24.14923,
      lng: 121.34301
    }
  },
  P066: {
    rank: 66,
    name: '小關山',
    elevation: 3249,
    category: MountainCategory.South1,
    coordinate: {
      lat: 23.15164,
      lng: 120.87612
    }
  },
  P067: {
    rank: 67,
    name: '義西請馬至山',
    elevation: 3245,
    category: MountainCategory.South3,
    coordinate: {
      lat: 23.58672,
      lng: 121.15326
    }
  },
  P068: {
    rank: 68,
    name: '牧山',
    elevation: 3241,
    category: MountainCategory.GanzhuowanGroup,
    coordinate: {
      lat: 23.8629,
      lng: 121.16021
    }
  },
  P069: {
    rank: 69,
    name: '玉山前峰',
    elevation: 3239,
    category: MountainCategory.YushanGroup,
    coordinate: {
      lat: 23.47558,
      lng: 120.91766
    }
  },
  P070: {
    rank: 70,
    name: '石門山',
    elevation: 3237,
    category: MountainCategory.HehuanGroup,
    coordinate: {
      lat: 24.15242,
      lng: 121.28455
    }
  },
  P071: {
    rank: 71,
    name: '無雙山',
    elevation: 3231,
    category: MountainCategory.South3,
    coordinate: {
      lat: 23.59101,
      lng: 121.05715
    }
  },
  P072: {
    rank: 72,
    name: '塔關山',
    elevation: 3222,
    category: MountainCategory.Nanheng3,
    coordinate: {
      lat: 23.25194,
      lng: 120.94124
    }
  },
  P073: {
    rank: 73,
    name: '馬比杉山',
    elevation: 3211,
    category: MountainCategory.North1,
    coordinate: {
      lat: 24.34823,
      lng: 121.48564
    }
  },
  P074: {
    rank: 74,
    name: '達芬尖山',
    elevation: 3208,
    category: MountainCategory.South2,
    coordinate: {
      lat: 23.43273,
      lng: 121.0132
    }
  },
  P075: {
    rank: 75,
    name: '雪山東峰',
    elevation: 3201,
    category: MountainCategory.XueshanGroup,
    coordinate: {
      lat: 24.38873,
      lng: 121.27196
    }
  },
  P076: {
    rank: 76,
    name: '南華山',
    elevation: 3184,
    category: MountainCategory.QilaiGroup,
    coordinate: {
      lat: 24.03935,
      lng: 121.28593
    }
  },
  P077: {
    rank: 77,
    name: '關山嶺山',
    elevation: 3176,
    category: MountainCategory.Nanheng3,
    coordinate: {
      lat: 23.27099,
      lng: 120.95948
    }
  },
  P078: {
    rank: 78,
    name: '海諾南山',
    elevation: 3174,
    category: MountainCategory.South1,
    coordinate: {
      lat: 23.18553,
      lng: 120.9113
    }
  },
  P079: {
    rank: 79,
    name: '中雪山',
    elevation: 3173,
    category: MountainCategory.XueshanGroup,
    coordinate: {
      lat: 24.33648,
      lng: 121.07806
    }
  },
  P080: {
    rank: 80,
    name: '閂山',
    elevation: 3168,
    category: MountainCategory.North2,
    coordinate: {
      lat: 24.2587,
      lng: 121.30987
    }
  },
  P081: {
    rank: 81,
    name: '甘薯峰',
    elevation: 3158,
    category: MountainCategory.North2,
    coordinate: {
      lat: 24.29048,
      lng: 121.38986
    }
  },
  P082: {
    rank: 82,
    name: '西合歡山',
    elevation: 3145,
    category: MountainCategory.HehuanGroup,
    coordinate: {
      lat: 24.17764,
      lng: 121.24454
    }
  },
  P083: {
    rank: 83,
    name: '審馬陣山',
    elevation: 3141,
    category: MountainCategory.North1,
    coordinate: {
      lat: 24.38016,
      lng: 121.41749
    }
  },
  P084: {
    rank: 84,
    name: '喀拉業山',
    elevation: 3133,
    category: MountainCategory.Wuling4,
    coordinate: {
      lat: 24.44978,
      lng: 121.32122
    }
  },
  P085: {
    rank: 85,
    name: '庫哈諾辛山',
    elevation: 3115,
    category: MountainCategory.Nanheng3,
    coordinate: {
      lat: 23.26274,
      lng: 120.90002
    }
  },
  P086: {
    rank: 86,
    name: '加利山',
    elevation: 3112,
    category: MountainCategory.DabaGroup,
    coordinate: {
      lat: 24.45948,
      lng: 121.2162
    }
  },
  P087: {
    rank: 87,
    name: '白石山',
    elevation: 3110,
    category: MountainCategory.NenggaoGroup,
    coordinate: {
      lat: 23.90748,
      lng: 121.27487
    }
  },
  P088: {
    rank: 88,
    name: '磐石山',
    elevation: 3106,
    category: MountainCategory.QilaiGroup,
    coordinate: {
      lat: 24.10471,
      lng: 121.38827
    }
  },
  P089: {
    rank: 89,
    name: '帕托魯山',
    elevation: 3101,
    category: MountainCategory.QilaiGroup,
    coordinate: {
      lat: 24.09946,
      lng: 121.46653
    }
  },
  P090: {
    rank: 90,
    name: '北大武山',
    elevation: 3092,
    category: MountainCategory.Other,
    coordinate: {
      lat: 22.62706,
      lng: 120.76138
    }
  },
  P091: {
    rank: 91,
    name: '西巒大山',
    elevation: 3081,
    category: MountainCategory.Other,
    coordinate: {
      lat: 23.69401,
      lng: 120.94722
    }
  },
  P092: {
    rank: 92,
    name: '塔芬山',
    elevation: 3070,
    category: MountainCategory.South2,
    coordinate: {
      lat: 23.40601,
      lng: 121.02681
    }
  },
  P093: {
    rank: 93,
    name: '立霧主山',
    elevation: 3069,
    category: MountainCategory.QilaiGroup,
    coordinate: {
      lat: 24.1248,
      lng: 121.44563
    }
  },
  P094: {
    rank: 94,
    name: '安東軍山',
    elevation: 3068,
    category: MountainCategory.NenggaoGroup,
    coordinate: {
      lat: 23.87271,
      lng: 121.26611
    }
  },
  P095: {
    rank: 95,
    name: '光頭山',
    elevation: 3060,
    category: MountainCategory.NenggaoGroup,
    coordinate: {
      lat: 23.93908,
      lng: 121.2731
    }
  },
  P096: {
    rank: 96,
    name: '羊頭山',
    elevation: 3035,
    category: MountainCategory.Zhongheng4Spicy,
    coordinate: {
      lat: 24.20869,
      lng: 121.37973
    }
  },
  P097: {
    rank: 97,
    name: '布拉克桑山',
    elevation: 3026,
    category: MountainCategory.XinkangTraverse,
    coordinate: {
      lat: 23.23312,
      lng: 121.07871
    }
  },
  P098: {
    rank: 98,
    name: '駒盆山',
    elevation: 3022,
    category: MountainCategory.MaboTraverse,
    coordinate: {
      lat: 23.54838,
      lng: 121.03249
    }
  },
  P099: {
    rank: 99,
    name: '六順山',
    elevation: 2999,
    category: MountainCategory.Other,
    coordinate: {
      lat: 23.72451,
      lng: 121.23957
    }
  },
  P100: {
    rank: 100,
    name: '鹿山',
    elevation: 2981,
    category: MountainCategory.YushanGroup,
    coordinate: {
      lat: 23.45063,
      lng: 120.98862
    }
  }
} as const
