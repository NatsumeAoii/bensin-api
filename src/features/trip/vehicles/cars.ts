import type { VehicleRow } from "./types";

/**
 * Car templates (real-world mixed-use consumption figures).
 * Sources are recorded per row (manufacturer / press-test / owner-reports / mixed).
 * Only models with a defensible real-world figure are included.
 */
export const CAR_ROWS: VehicleRow[] = [
  // Toyota
  ["Toyota", "Agya", 1197, 16, 14, 18, "car", 36, "owner-reports"],
  ["Toyota", "Alphard 2.5 Hybrid", 2487, 16, 14, 19, "car", 52, "press-test"],
  ["Toyota", "Avanza", 1329, 14, 12, 16, "car", 43, "owner-reports"],
  ["Toyota", "Avanza 1.5", 1496, 14, 12, 17, "car", 43, "press-test"],
  ["Toyota", "Calya", 1197, 16, 13, 20, "car", 36, "press-test"],
  ["Toyota", "Camry 2.5 Hybrid", 2487, 20, 17, 24, "car", 50, "press-test"],
  ["Toyota", "Corolla Altis 1.8", 1798, 14, 12, 17, "car", 50, "press-test"],
  ["Toyota", "Corolla Altis Hybrid 1.8", 1798, 20, 17, 23, "car", 43, "press-test"],
  ["Toyota", "Corolla Cross 1.8", 1798, 14, 12, 16, "car", 47, "press-test"],
  ["Toyota", "Corolla Cross Hybrid 1.8", 1798, 22, 18, 28, "car", 36, "press-test"],
  ["Toyota", "Fortuner", 2755, 11, 9, 13, "car", 80, "press-test"],
  ["Toyota", "HiAce Commuter 2.8 Diesel", 2755, 9, 8, 11, "car", 70, "owner-reports"],
  ["Toyota", "HiAce Premio 2.8 Diesel", 2755, 10, 8, 12, "car", 70, "owner-reports"],
  ["Toyota", "Hilux 2.4 Diesel", 2393, 11, 9, 14, "car", 80, "press-test"],
  ["Toyota", "Hilux Rangga 2.4 Diesel", 2393, 12, 10, 15, "car", 55, "press-test"],
  ["Toyota", "Innova Reborn 2.0 Bensin", 1998, 10, 8, 13, "car", 55, "press-test"],
  ["Toyota", "Innova Reborn 2.4 Diesel", 2393, 13, 11, 16, "car", 55, "press-test"],
  ["Toyota", "Innova Zenix", 1987, 15, 13, 18, "car", 55, "press-test"],
  ["Toyota", "Kijang Innova Zenix Hybrid 2.0", 1987, 18, 14, 23, "car", 52, "press-test"],
  ["Toyota", "Raize", 998, 16, 14, 18, "car", 36, "owner-reports"],
  ["Toyota", "Rush", 1496, 13, 11, 15, "car", 45, "owner-reports"],
  ["Toyota", "Sienta 1.5", 1496, 14, 12, 17, "car", 42, "press-test"],
  ["Toyota", "Veloz 1.5", 1496, 15, 12, 18, "car", 43, "press-test"],
  ["Toyota", "Vios 1.5", 1496, 16, 14, 20, "car", 42, "press-test"],
  ["Toyota", "Voxy 2.0", 1986, 13, 11, 15, "car", 52, "press-test"],
  ["Toyota", "Yaris", 1496, 14, 12, 16, "car", 42, "owner-reports"],
  ["Toyota", "Yaris Cross Hybrid 1.5", 1496, 26, 20, 31, "car", 36, "press-test"],

  // Daihatsu
  ["Daihatsu", "Ayla 1.0", 998, 18, 15, 22, "car", 36, "owner-reports"],
  ["Daihatsu", "Ayla 1.2", 1198, 18, 14, 24, "car", 36, "press-test"],
  ["Daihatsu", "Gran Max 1.3", 1298, 12, 10, 14, "car", 43, "owner-reports"],
  ["Daihatsu", "Gran Max 1.5", 1496, 11, 9, 13, "car", 43, "owner-reports"],
  ["Daihatsu", "Gran Max Minibus 1.5", 1496, 11, 9, 13, "car", 43, "press-test"],
  ["Daihatsu", "Luxio 1.5", 1495, 12, 10, 14, "car", 43, "press-test"],
  ["Daihatsu", "Rocky 1.0T", 998, 16, 14, 18, "car", 36, "owner-reports"],
  ["Daihatsu", "Sigra 1.0", 998, 17, 14, 20, "car", 36, "owner-reports"],
  ["Daihatsu", "Sigra", 1197, 16, 14, 18, "car", 36, "owner-reports"],
  ["Daihatsu", "Sirion 1.3", 1329, 15, 13, 17, "car", 36, "owner-reports"],
  ["Daihatsu", "Terios", 1496, 13, 11, 15, "car", 45, "owner-reports"],
  ["Daihatsu", "Xenia", 1329, 14, 12, 16, "car", 43, "owner-reports"],
  ["Daihatsu", "Xenia 1.5", 1496, 14, 12, 16, "car", 43, "owner-reports"],

  // Honda
  ["Honda", "Accord 1.5T", 1498, 13, 10, 16, "car", 56, "press-test"],
  ["Honda", "Brio", 1199, 16, 14, 19, "car", 35, "press-test"],
  ["Honda", "BR-V 1.5", 1498, 15, 13, 17, "car", 42, "press-test"],
  ["Honda", "City 1.5", 1498, 16, 14, 18, "car", 40, "press-test"],
  ["Honda", "City Hatchback RS 1.5", 1498, 15, 13, 18, "car", 40, "press-test"],
  ["Honda", "Civic RS 1.5T", 1498, 13, 11, 15, "car", 47, "press-test"],
  ["Honda", "CR-V 1.5T", 1498, 12, 10, 15, "car", 57, "press-test"],
  ["Honda", "CR-V 2.0 (legacy)", 1997, 10, 8, 12, "car", 58, "owner-reports"],
  ["Honda", "Freed 1.5", 1497, 13, 10, 16, "car", 42, "owner-reports"],
  ["Honda", "HR-V", 1498, 14, 12, 16, "car", 40, "press-test"],
  ["Honda", "HR-V 1.5T RS", 1498, 13, 11, 15, "car", 40, "press-test"],
  ["Honda", "Jazz 1.5 (legacy)", 1497, 14, 12, 16, "car", 40, "owner-reports"],
  ["Honda", "Mobilio 1.5", 1496, 15, 13, 18, "car", 42, "press-test"],
  ["Honda", "Stream 1.7 (legacy)", 1668, 11, 9, 13, "car", 55, "owner-reports"],
  ["Honda", "WR-V 1.5", 1498, 15, 13, 18, "car", 40, "press-test"],

  // Suzuki
  ["Suzuki", "APV Arena 1.5", 1493, 10, 8, 12, "car", 46, "press-test"],
  ["Suzuki", "Baleno 1.5", 1462, 16, 13, 19, "car", 37, "press-test"],
  ["Suzuki", "Carry Pick Up 1.5", 1462, 13, 11, 15, "car", 43, "owner-reports"],
  ["Suzuki", "Ertiga", 1462, 14, 12, 16, "car", 45, "press-test"],
  ["Suzuki", "Ertiga Hybrid 1.5", 1462, 17, 14, 22, "car", 45, "press-test"],
  ["Suzuki", "Ignis 1.2", 1197, 19, 16, 22, "car", 32, "press-test"],
  ["Suzuki", "Jimny 5-door 1.5", 1462, 13, 11, 15, "car", 40, "owner-reports"],
  ["Suzuki", "Karimun Wagon R 1.0 (legacy)", 998, 18, 15, 22, "car", 35, "owner-reports"],
  ["Suzuki", "S-Presso 1.0", 998, 20, 17, 23, "car", 27, "press-test"],
  ["Suzuki", "XL7", 1462, 14, 12, 16, "car", 45, "owner-reports"],

  // Mitsubishi
  ["Mitsubishi", "L300 2.3 Diesel", 2268, 10, 8, 13, "car", 47, "owner-reports"],
  ["Mitsubishi", "Pajero Sport", 2442, 10, 8, 12, "car", 68, "press-test"],
  ["Mitsubishi", "Triton 2.4 Diesel", 2442, 10, 8, 12, "car", 75, "press-test"],
  ["Mitsubishi", "Xpander", 1499, 13, 11, 15, "car", 45, "press-test"],
  ["Mitsubishi", "Xpander Cross 1.5", 1499, 13, 11, 15, "car", 45, "press-test"],
  ["Mitsubishi", "Xforce 1.5", 1499, 14, 12, 17, "car", 42, "press-test"],

  // Nissan
  ["Nissan", "Livina", 1498, 13, 11, 15, "car", 52, "owner-reports"],
  ["Nissan", "Serena 2.0 (C27)", 1997, 12, 10, 14, "car", 52, "owner-reports"],

  // Isuzu
  ["Isuzu", "D-Max 1.9 Diesel", 1898, 13, 10, 16, "car", 76, "press-test"],
  ["Isuzu", "MU-X 1.9 Diesel", 1898, 12, 10, 15, "car", 80, "press-test"],
  ["Isuzu", "Panther (legacy)", 2499, 12, 10, 14, "car", 55, "owner-reports"],
  ["Isuzu", "Traga Pick Up 2.5 Diesel", 2499, 11, 9, 13, "car", 50, "owner-reports"],

  // Wuling
  ["Wuling", "Almaz 1.5T", 1451, 11, 9, 13, "car", 52, "press-test"],
  ["Wuling", "Alvez 1.5", 1485, 13, 11, 15, "car", 45, "press-test"],
  ["Wuling", "Confero 1.5", 1485, 12, 10, 14, "car", 42, "owner-reports"],
  ["Wuling", "Cortez 1.5T", 1451, 11, 9, 13, "car", 52, "owner-reports"],
  ["Wuling", "Formo 1.2", 1206, 13, 11, 16, "car", 42, "owner-reports"],
  ["Wuling", "Formo Max 1.5", 1485, 12, 10, 14, "car", 50, "owner-reports"],

  // Hyundai
  ["Hyundai", "Creta 1.5", 1497, 13, 11, 16, "car", 40, "press-test"],
  ["Hyundai", "Palisade 2.2 Diesel", 2199, 11, 9, 13, "car", 71, "press-test"],
  ["Hyundai", "Santa Fe 2.2 Diesel", 2151, 12, 10, 14, "car", 67, "press-test"],
  ["Hyundai", "Stargazer 1.5", 1497, 13, 11, 15, "car", 40, "press-test"],
  ["Hyundai", "Stargazer X 1.5", 1497, 13, 11, 15, "car", 40, "press-test"],
  ["Hyundai", "Tucson 2.0", 1999, 12, 10, 14, "car", 54, "press-test"],

  // Kia
  ["Kia", "Carens 1.5", 1497, 13, 11, 15, "car", 45, "press-test"],
  ["Kia", "Carnival 2.2 Diesel", 2151, 11, 9, 13, "car", 72, "press-test"],
  ["Kia", "Picanto 1.2", 1248, 15, 13, 18, "car", 35, "owner-reports"],
  ["Kia", "Rio 1.4 (legacy)", 1396, 14, 12, 16, "car", 45, "owner-reports"],
  ["Kia", "Seltos 1.5", 1497, 13, 11, 16, "car", 50, "press-test"],
  ["Kia", "Sonet 1.5", 1497, 13, 11, 15, "car", 45, "press-test"],
  ["Kia", "Sportage 2.0", 1999, 12, 10, 14, "car", 54, "press-test"],

  // Nissan
  ["Nissan", "Evalia 1.5 (legacy)", 1498, 12, 10, 14, "car", 55, "owner-reports"],
  ["Nissan", "Grand Livina 1.5 (legacy)", 1498, 13, 11, 15, "car", 52, "owner-reports"],
  ["Nissan", "Juke 1.5 CVT (legacy)", 1498, 13, 11, 15, "car", 46, "owner-reports"],
  ["Nissan", "Kicks e-Power 1.2", 1198, 22, 18, 27, "car", 41, "press-test"],
  ["Nissan", "Magnite 1.0T", 999, 15, 13, 18, "car", 40, "press-test"],
  ["Nissan", "March 1.2 (legacy)", 1198, 17, 14, 20, "car", 41, "owner-reports"],
  ["Nissan", "Terra 2.5 Diesel", 2488, 11, 9, 13, "car", 80, "press-test"],
  ["Nissan", "X-Trail 2.5", 2488, 11, 9, 13, "car", 55, "owner-reports"],

  // Mazda
  ["Mazda", "2 Hatchback 1.5", 1496, 14, 12, 17, "car", 44, "press-test"],
  ["Mazda", "2 Sedan 1.5", 1496, 14, 12, 17, "car", 44, "press-test"],
  ["Mazda", "3 Hatchback 2.0", 1998, 12, 10, 14, "car", 51, "press-test"],
  ["Mazda", "3 Sedan 2.0", 1998, 12, 10, 14, "car", 51, "press-test"],
  ["Mazda", "6 Sedan 2.5", 2488, 11, 9, 13, "car", 62, "press-test"],
  ["Mazda", "Biante 2.0 (legacy)", 1998, 10, 8, 12, "car", 60, "owner-reports"],
  ["Mazda", "CX-3 1.5", 1496, 14, 12, 17, "car", 44, "press-test"],
  ["Mazda", "CX-30 2.0", 1998, 13, 11, 15, "car", 51, "press-test"],
  ["Mazda", "CX-5 2.5", 2488, 11, 9, 13, "car", 56, "press-test"],
  ["Mazda", "CX-8 2.5", 2488, 11, 9, 13, "car", 72, "press-test"],
  ["Mazda", "CX-9 2.5T", 2488, 10, 8, 12, "car", 72, "press-test"],

  // MG
  ["MG", "ZS 1.5", 1498, 13, 11, 15, "car", 45, "press-test"],
  ["MG", "HS 1.5T", 1490, 11, 9, 13, "car", 55, "press-test"],

  // DFSK
  ["DFSK", "Gelora 1.5", 1498, 11, 9, 13, "car", 42, "owner-reports"],
  ["DFSK", "Glory 560 1.5T", 1498, 11, 9, 13, "car", 50, "owner-reports"],
  ["DFSK", "Glory i-Auto 1.5T", 1499, 11, 9, 13, "car", 55, "owner-reports"],
  ["DFSK", "Super Cab 1.5", 1498, 11, 9, 13, "car", 42, "owner-reports"],

  // Chery
  ["Chery", "Omoda 5 1.5T", 1498, 11, 9, 13, "car", 51, "press-test"],
  ["Chery", "Tiggo 5X 1.5", 1498, 12, 10, 14, "car", 51, "press-test"],
  ["Chery", "Tiggo 7 Pro 1.5T", 1498, 11, 9, 13, "car", 51, "press-test"],
  ["Chery", "Tiggo 8 Pro 2.0T", 1998, 10, 8, 12, "car", 51, "press-test"],
];
