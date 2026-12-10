// Full make / model / year catalog. Any year in a model's production run can be bought.
// Prices are simulated in-game values (depreciation curve + collector premium), not live listings.
// Each entry: [model, firstYear, lastYear, class, msrp (2026 $), perfTier 0-4, collector 0-3]
// Classes map to one of the 3D body models (see CLASS below); trucks use the procedural pickup.

export const GAME_YEAR = 2026;

export const CLASS = {
  city: { body: 'sedan', model3d: 'retro', len: 3.7, wid: 1.65, top: 42, accel: 6.2, handling: 0.98 },
  compact: { body: 'sedan', model3d: 'sport', len: 4.6, wid: 1.78, top: 47, accel: 7.4, handling: 0.92 },
  hatch: { body: 'sedan', model3d: 'hatch', len: 4.3, wid: 1.78, top: 49, accel: 8.0, handling: 1.02 },
  sedan: { body: 'sedan', model3d: 'exec', len: 4.9, wid: 1.84, top: 51, accel: 8.0, handling: 0.94 },
  luxury: { body: 'sedan', model3d: 'exec', len: 5.0, wid: 1.9, top: 60, accel: 9.8, handling: 1.0, lux: true },
  limo: { body: 'sedan', model3d: 'limo', len: 5.4, wid: 1.93, top: 64, accel: 10, handling: 0.94, lux: true },
  ev: { body: 'sedan', model3d: 'ev', len: 4.9, wid: 1.92, top: 64, accel: 13, handling: 1.04, smooth: true },
  coupe: { body: 'coupe', model3d: 'rearcoupe', len: 4.4, wid: 1.8, top: 62, accel: 10, handling: 1.12 },
  muscle: { body: 'muscle', model3d: 'muscle', len: 4.9, wid: 1.9, top: 64, accel: 11, handling: 0.9 },
  sports: { body: 'midengine', model3d: 'gt', len: 4.6, wid: 1.92, top: 76, accel: 13, handling: 1.16 },
  rear: { body: 'coupe', model3d: 'rearcoupe', len: 4.5, wid: 1.85, top: 80, accel: 13.5, handling: 1.22, rear: true },
  super: { body: 'midengine', model3d: 'supercar', len: 4.6, wid: 1.96, top: 88, accel: 16, handling: 1.27, wedge: true },
  suv: { body: 'suv', model3d: 'suv', len: 5.0, wid: 1.98, top: 52, accel: 8, handling: 0.84 },
  offroad: { body: 'suv', model3d: 'offroad', len: 4.5, wid: 1.92, top: 44, accel: 7.2, handling: 0.8, boxy: true },
  truck: { body: 'pickup', model3d: null, len: 5.9, wid: 2.03, top: 48, accel: 7.8, handling: 0.78 },
  van: { body: 'suv', model3d: 'suv', len: 5.15, wid: 1.99, top: 48, accel: 7, handling: 0.8 },
};

export const MAKES = {
  'Acura': [['Integra', 1986, 2026, 'compact', 33000, 1, 1], ['NSX', 1991, 2022, 'super', 170000, 3, 2], ['TLX', 2015, 2026, 'sedan', 46000, 1], ['MDX', 2001, 2026, 'suv', 52000, 1], ['RDX', 2007, 2026, 'suv', 45000, 1]],
  'Alfa Romeo': [['Giulia Quadrifoglio', 2017, 2026, 'luxury', 82000, 3], ['Stelvio', 2018, 2026, 'suv', 50000, 1], ['Spider', 1966, 1993, 'coupe', 30000, 0, 2]],
  'Aston Martin': [['DB5', 1963, 1965, 'coupe', 120000, 2, 3], ['DB11', 2017, 2023, 'sports', 220000, 3], ['DB12', 2024, 2026, 'sports', 250000, 4], ['Vantage', 2005, 2026, 'sports', 190000, 3], ['DBX', 2021, 2026, 'suv', 200000, 3]],
  'Audi': [['A4', 1995, 2026, 'sedan', 45000, 1], ['A6', 1995, 2026, 'luxury', 60000, 1], ['A8', 1994, 2026, 'limo', 92000, 2], ['RS6 Avant', 2003, 2026, 'luxury', 125000, 4], ['R8', 2007, 2024, 'super', 160000, 4, 1], ['TT', 1999, 2023, 'coupe', 52000, 1], ['Q5', 2009, 2026, 'suv', 49000, 1], ['Q7', 2007, 2026, 'suv', 62000, 1], ['e-tron GT', 2022, 2026, 'ev', 110000, 4]],
  'BMW': [['2002', 1968, 1976, 'compact', 30000, 0, 2], ['3 Series', 1975, 2026, 'sedan', 47000, 1], ['M3', 1986, 2026, 'sedan', 78000, 3, 1], ['5 Series', 1972, 2026, 'luxury', 60000, 1], ['M5', 1985, 2026, 'luxury', 122000, 4], ['7 Series', 1977, 2026, 'limo', 100000, 2], ['M4', 2014, 2026, 'coupe', 80000, 3], ['Z4', 2003, 2026, 'coupe', 55000, 2], ['i8', 2014, 2020, 'super', 148000, 2, 1], ['X5', 2000, 2026, 'suv', 68000, 1], ['X7', 2019, 2026, 'suv', 84000, 2], ['i4', 2022, 2026, 'ev', 58000, 2], ['i7', 2023, 2026, 'ev', 108000, 2]],
  'Bentley': [['Continental GT', 2003, 2026, 'luxury', 240000, 3], ['Flying Spur', 2005, 2026, 'limo', 220000, 3], ['Bentayga', 2016, 2026, 'suv', 200000, 2]],
  'Bugatti': [['Veyron', 2005, 2015, 'super', 1900000, 4, 2], ['Chiron', 2016, 2024, 'super', 3000000, 4, 2]],
  'Buick': [['Grand National', 1982, 1987, 'muscle', 45000, 2, 2], ['LeSabre', 1959, 2005, 'sedan', 35000, 0], ['Enclave', 2008, 2026, 'suv', 46000, 0], ['Riviera', 1963, 1999, 'coupe', 40000, 1, 1]],
  'Cadillac': [['Eldorado', 1953, 2002, 'limo', 60000, 1, 2], ['DeVille', 1959, 2005, 'limo', 50000, 0, 1], ['CTS-V', 2004, 2019, 'luxury', 90000, 3], ['CT5-V Blackwing', 2022, 2026, 'luxury', 95000, 4], ['Escalade', 1999, 2026, 'suv', 104900, 2], ['Lyriq', 2023, 2026, 'ev', 60000, 1]],
  'Chevrolet': [['Bel Air', 1950, 1975, 'sedan', 40000, 0, 3], ['Impala', 1958, 2020, 'sedan', 38000, 1, 2], ['Chevelle SS', 1964, 1977, 'muscle', 50000, 2, 3], ['Camaro', 1967, 2024, 'muscle', 45000, 3, 1], ['Corvette', 1953, 2026, 'sports', 72400, 3, 1], ['Monte Carlo', 1970, 2007, 'muscle', 35000, 1, 1], ['Malibu', 1964, 2025, 'sedan', 28000, 0], ['Cruze', 2011, 2019, 'compact', 22000, 0], ['Caprice', 1965, 1996, 'sedan', 40000, 1, 1], ['Nova', 1962, 1979, 'muscle', 36000, 1, 2], ['Silverado', 1999, 2026, 'truck', 52000, 1], ['C10', 1960, 1987, 'truck', 40000, 0, 2], ['Tahoe', 1995, 2026, 'suv', 62000, 1], ['Suburban', 1935, 2026, 'suv', 65000, 0], ['Bolt EV', 2017, 2026, 'ev', 30000, 0]],
  'Chrysler': [['300', 2005, 2023, 'sedan', 40000, 1], ['Pacifica', 2017, 2026, 'van', 42000, 0], ['PT Cruiser', 2001, 2010, 'city', 22000, 0]],
  'Dodge': [['Charger', 1966, 2026, 'muscle', 55000, 3, 2], ['Challenger', 1970, 2023, 'muscle', 58000, 3, 2], ['Viper', 1992, 2017, 'sports', 100000, 4, 2], ['Durango', 1998, 2026, 'suv', 45000, 1], ['Dart', 1960, 1976, 'compact', 28000, 0, 1], ['Coronet', 1965, 1976, 'muscle', 42000, 2, 2]],
  'Ferrari': [['250 GTO', 1962, 1964, 'sports', 900000, 3, 3], ['Testarossa', 1984, 1996, 'super', 180000, 3, 2], ['F40', 1987, 1992, 'super', 1200000, 4, 3], ['458 Italia', 2010, 2015, 'super', 240000, 4, 1], ['488 GTB', 2016, 2019, 'super', 260000, 4], ['F8 Tributo', 2020, 2023, 'super', 280000, 4], ['296 GTB', 2022, 2026, 'super', 320000, 4], ['SF90 Stradale', 2020, 2026, 'super', 520000, 4], ['Roma', 2020, 2026, 'sports', 245000, 3], ['Purosangue', 2023, 2026, 'suv', 400000, 3]],
  'Fiat': [['500', 1957, 2026, 'city', 22000, 0, 1], ['124 Spider', 1966, 2020, 'coupe', 30000, 1, 1]],
  'Ford': [['Model T', 1908, 1927, 'city', 30000, 0, 2], ['Mustang', 1964, 2026, 'muscle', 45000, 2, 2], ['Mustang Shelby GT500', 1967, 2022, 'muscle', 85000, 4, 2], ['Thunderbird', 1955, 2005, 'coupe', 40000, 1, 2], ['Torino', 1968, 1976, 'muscle', 38000, 1, 1], ['Crown Victoria', 1992, 2011, 'sedan', 32000, 0], ['Taurus', 1986, 2019, 'sedan', 30000, 0], ['Focus', 2000, 2018, 'hatch', 22000, 0], ['Fusion', 2006, 2020, 'sedan', 26000, 0], ['GT', 2005, 2022, 'super', 500000, 4, 2], ['F-150', 1975, 2026, 'truck', 52000, 1], ['F-150 Raptor', 2010, 2026, 'truck', 80000, 2], ['Bronco', 1966, 2026, 'offroad', 45000, 1, 1], ['Explorer', 1991, 2026, 'suv', 42000, 0], ['Expedition', 1997, 2026, 'suv', 62000, 0], ['Mustang Mach-E', 2021, 2026, 'ev', 46000, 2]],
  'GMC': [['Sierra', 1999, 2026, 'truck', 55000, 1], ['Yukon', 1992, 2026, 'suv', 62000, 1], ['Hummer EV', 2022, 2026, 'offroad', 95000, 3]],
  'Honda': [['Civic', 1973, 2026, 'compact', 26000, 1], ['Civic Type R', 1997, 2026, 'hatch', 45000, 3, 1], ['Accord', 1976, 2026, 'sedan', 30000, 1], ['S2000', 2000, 2009, 'coupe', 35000, 2, 2], ['NSX', 1991, 2005, 'sports', 90000, 3, 2], ['Prelude', 1979, 2001, 'coupe', 28000, 1, 1], ['CR-V', 1997, 2026, 'suv', 32000, 0], ['Pilot', 2003, 2026, 'suv', 42000, 0], ['Odyssey', 1995, 2026, 'van', 40000, 0], ['Fit', 2007, 2020, 'city', 18000, 0]],
  'Hyundai': [['Elantra', 1991, 2026, 'compact', 23000, 0], ['Sonata', 1989, 2026, 'sedan', 28000, 0], ['Ioniq 5', 2022, 2026, 'ev', 45000, 2], ['Ioniq 5 N', 2025, 2026, 'ev', 67000, 3], ['Tucson', 2005, 2026, 'suv', 30000, 0], ['Palisade', 2020, 2026, 'suv', 40000, 0], ['Veloster N', 2019, 2022, 'hatch', 33000, 2]],
  'Infiniti': [['Q50', 2014, 2025, 'sedan', 45000, 1], ['G35', 2003, 2007, 'coupe', 32000, 1], ['QX80', 2004, 2026, 'suv', 85000, 1]],
  'Jaguar': [['E-Type', 1961, 1975, 'sports', 100000, 2, 3], ['XJ', 1968, 2019, 'limo', 80000, 1, 1], ['F-Type', 2014, 2024, 'sports', 80000, 3], ['F-Pace', 2017, 2026, 'suv', 58000, 1]],
  'Jeep': [['Wrangler', 1987, 2026, 'offroad', 38000, 0], ['Wrangler Rubicon', 2003, 2026, 'offroad', 48000, 1], ['CJ-7', 1976, 1986, 'offroad', 30000, 0, 2], ['Grand Cherokee', 1993, 2026, 'suv', 45000, 1], ['Grand Cherokee Trackhawk', 2018, 2021, 'suv', 90000, 3], ['Cherokee XJ', 1984, 2001, 'offroad', 30000, 0, 1], ['Gladiator', 2020, 2026, 'truck', 42000, 0]],
  'Kia': [['Forte', 2010, 2026, 'compact', 22000, 0], ['K5', 2021, 2026, 'sedan', 28000, 1], ['Stinger', 2018, 2023, 'luxury', 42000, 2], ['Telluride', 2020, 2026, 'suv', 40000, 0], ['EV6', 2022, 2026, 'ev', 45000, 2], ['Soul', 2010, 2025, 'city', 22000, 0]],
  'Lamborghini': [['Miura', 1966, 1973, 'super', 200000, 3, 3], ['Countach', 1974, 1990, 'super', 300000, 3, 3], ['Diablo', 1990, 2001, 'super', 250000, 4, 2], ['Murciélago', 2002, 2010, 'super', 280000, 4, 2], ['Gallardo', 2004, 2014, 'super', 200000, 4, 1], ['Aventador', 2012, 2022, 'super', 420000, 4, 1], ['Huracán', 2015, 2024, 'super', 268000, 4], ['Revuelto', 2024, 2026, 'super', 610000, 4], ['Urus', 2019, 2026, 'suv', 235000, 4]],
  'Land Rover': [['Defender', 1983, 2026, 'offroad', 62000, 1, 1], ['Range Rover', 1970, 2026, 'suv', 110000, 2], ['Range Rover Sport', 2005, 2026, 'suv', 85000, 2]],
  'Lexus': [['LS', 1990, 2026, 'limo', 82000, 1], ['IS', 1999, 2026, 'sedan', 42000, 1], ['LFA', 2011, 2012, 'super', 700000, 4, 3], ['LC 500', 2018, 2026, 'sports', 100000, 3], ['RX', 1999, 2026, 'suv', 52000, 0], ['GX', 2003, 2026, 'offroad', 65000, 0], ['LX', 1996, 2026, 'suv', 95000, 1]],
  'Lincoln': [['Continental', 1939, 2020, 'limo', 55000, 0, 2], ['Town Car', 1981, 2011, 'limo', 45000, 0, 1], ['Navigator', 1998, 2026, 'suv', 90000, 1]],
  'Lotus': [['Elise', 1996, 2021, 'coupe', 60000, 2, 1], ['Emira', 2023, 2026, 'sports', 100000, 3]],
  'Maserati': [['GranTurismo', 2008, 2026, 'sports', 140000, 3], ['Quattroporte', 2004, 2023, 'luxury', 110000, 2], ['MC20', 2022, 2026, 'super', 240000, 4], ['Levante', 2017, 2024, 'suv', 90000, 2]],
  'Mazda': [['Miata MX-5', 1990, 2026, 'coupe', 32000, 1, 1], ['RX-7', 1979, 2002, 'coupe', 45000, 2, 2], ['RX-8', 2004, 2012, 'coupe', 30000, 1], ['Mazda3', 2004, 2026, 'hatch', 25000, 0], ['Mazda6', 2003, 2021, 'sedan', 28000, 0], ['CX-5', 2013, 2026, 'suv', 30000, 0], ['CX-90', 2024, 2026, 'suv', 42000, 1]],
  'McLaren': [['F1', 1993, 1998, 'super', 2000000, 4, 3], ['570S', 2016, 2021, 'super', 195000, 4], ['720S', 2018, 2023, 'super', 300000, 4], ['750S', 2024, 2026, 'super', 330000, 4], ['Artura', 2022, 2026, 'super', 240000, 4], ['P1', 2014, 2015, 'super', 1150000, 4, 3]],
  'Mercedes-Benz': [['300SL Gullwing', 1954, 1963, 'sports', 200000, 2, 3], ['C-Class', 1994, 2026, 'sedan', 48000, 1], ['E-Class', 1994, 2026, 'luxury', 63000, 1], ['S-Class', 1972, 2026, 'limo', 118000, 2], ['AMG GT', 2016, 2026, 'sports', 135000, 4], ['SL', 1954, 2026, 'sports', 110000, 2, 1], ['G-Class', 1979, 2026, 'offroad', 145000, 2, 1], ['G63 AMG', 2013, 2026, 'offroad', 185000, 3], ['GLE', 2016, 2026, 'suv', 65000, 1], ['EQS', 2022, 2026, 'ev', 105000, 2], ['Sprinter', 1995, 2026, 'van', 50000, 0]],
  'Mercedes-Maybach': [['S 680', 2021, 2026, 'limo', 238000, 3], ['GLS 600', 2021, 2026, 'suv', 180000, 2]],
  'Mini': [['Cooper', 1959, 2026, 'city', 28000, 1, 1], ['Cooper S', 2002, 2026, 'city', 34000, 2]],
  'Mitsubishi': [['Lancer Evolution', 1992, 2016, 'compact', 40000, 3, 2], ['3000GT', 1991, 1999, 'coupe', 35000, 2, 1], ['Eclipse', 1990, 2012, 'coupe', 25000, 1, 1], ['Outlander', 2003, 2026, 'suv', 30000, 0]],
  'Nissan': [['Skyline GT-R', 1969, 2002, 'coupe', 60000, 3, 3], ['GT-R', 2009, 2024, 'sports', 120000, 4, 1], ['350Z', 2003, 2009, 'coupe', 32000, 2, 1], ['370Z', 2009, 2020, 'coupe', 35000, 2], ['Z', 2023, 2026, 'coupe', 45000, 3], ['240SX', 1989, 1998, 'coupe', 25000, 1, 2], ['Altima', 1993, 2026, 'sedan', 28000, 0], ['Sentra', 1982, 2026, 'compact', 22000, 0], ['Maxima', 1981, 2023, 'sedan', 38000, 1], ['Titan', 2004, 2024, 'truck', 48000, 1], ['Patrol', 1951, 2026, 'offroad', 60000, 1], ['Leaf', 2011, 2026, 'ev', 30000, 0]],
  'Oldsmobile': [['Cutlass 442', 1964, 1980, 'muscle', 40000, 2, 2], ['Toronado', 1966, 1992, 'coupe', 40000, 1, 1]],
  'Plymouth': [['Barracuda', 1964, 1974, 'muscle', 45000, 2, 3], ['Road Runner', 1968, 1980, 'muscle', 42000, 2, 2], ['Fury', 1956, 1978, 'sedan', 38000, 1, 2]],
  'Pontiac': [['GTO', 1964, 2006, 'muscle', 42000, 2, 3], ['Firebird Trans Am', 1969, 2002, 'muscle', 40000, 2, 2], ['Bonneville', 1957, 2005, 'sedan', 35000, 0, 1], ['Fiero', 1984, 1988, 'coupe', 22000, 0, 1]],
  'Porsche': [['356', 1948, 1965, 'rear', 60000, 1, 3], ['911', 1964, 2026, 'rear', 131300, 3, 1], ['911 Turbo S', 1975, 2026, 'rear', 230000, 4, 1], ['911 GT3 RS', 2004, 2026, 'rear', 240000, 4, 2], ['Carrera GT', 2004, 2007, 'super', 450000, 4, 3], ['918 Spyder', 2014, 2015, 'super', 850000, 4, 3], ['Boxster', 1997, 2026, 'coupe', 72000, 2], ['Cayman', 2006, 2026, 'coupe', 75000, 3], ['Panamera', 2010, 2026, 'luxury', 105000, 3], ['Taycan', 2020, 2026, 'ev', 100000, 4], ['Cayenne', 2003, 2026, 'suv', 85000, 2], ['Macan', 2015, 2026, 'suv', 65000, 2]],
  'Ram': [['1500', 2009, 2026, 'truck', 52000, 1], ['1500 TRX', 2021, 2024, 'truck', 98000, 3], ['2500 Heavy Duty', 2010, 2026, 'truck', 60000, 0]],
  'Rivian': [['R1T', 2022, 2026, 'truck', 72000, 3], ['R1S', 2022, 2026, 'suv', 78000, 3]],
  'Rolls-Royce': [['Silver Shadow', 1965, 1980, 'limo', 60000, 0, 2], ['Phantom', 2003, 2026, 'limo', 480000, 2], ['Ghost', 2010, 2026, 'limo', 350000, 2], ['Cullinan', 2019, 2026, 'suv', 392000, 2], ['Spectre', 2024, 2026, 'ev', 425000, 3]],
  'Shelby': [['Cobra 427', 1965, 1967, 'sports', 150000, 3, 3], ['GT350', 1965, 1970, 'muscle', 90000, 3, 3]],
  'Subaru': [['Impreza WRX STI', 1994, 2021, 'compact', 42000, 3, 1], ['WRX', 2015, 2026, 'compact', 36000, 2], ['BRZ', 2013, 2026, 'coupe', 32000, 2], ['Outback', 1995, 2026, 'suv', 32000, 0], ['Forester', 1998, 2026, 'suv', 30000, 0]],
  'Tesla': [['Roadster', 2008, 2012, 'coupe', 110000, 3, 1], ['Model S', 2012, 2026, 'ev', 80000, 3], ['Model S Plaid', 2021, 2026, 'ev', 89990, 4], ['Model 3', 2017, 2026, 'ev', 42000, 2], ['Model X', 2016, 2026, 'suv', 85000, 3], ['Model Y', 2020, 2026, 'suv', 45000, 2], ['Cybertruck', 2024, 2026, 'truck', 80000, 3]],
  'Toyota': [['Corolla', 1966, 2026, 'compact', 24000, 0], ['Camry', 1983, 2026, 'sedan', 30000, 0], ['Avalon', 1995, 2022, 'sedan', 38000, 0], ['Prius', 2001, 2026, 'compact', 30000, 0], ['Supra', 1979, 2026, 'coupe', 58000, 3, 2], ['GR86', 2013, 2026, 'coupe', 32000, 2], ['MR2', 1985, 2007, 'coupe', 25000, 1, 1], ['Celica', 1970, 2006, 'coupe', 25000, 1, 1], ['AE86 Corolla', 1983, 1987, 'hatch', 25000, 1, 2], ['Land Cruiser', 1951, 2026, 'offroad', 60000, 1, 1], ['4Runner', 1984, 2026, 'offroad', 45000, 0], ['RAV4', 1996, 2026, 'suv', 32000, 0], ['Highlander', 2001, 2026, 'suv', 42000, 0], ['Sequoia', 2001, 2026, 'suv', 65000, 0], ['Tacoma', 1995, 2026, 'truck', 38000, 0], ['Tundra', 2000, 2026, 'truck', 50000, 1], ['Sienna', 1998, 2026, 'van', 40000, 0]],
  'Volkswagen': [['Beetle', 1938, 2019, 'city', 25000, 0, 2], ['Golf GTI', 1976, 2026, 'hatch', 33000, 2, 1], ['Golf R', 2004, 2026, 'hatch', 46000, 3], ['Jetta', 1980, 2026, 'compact', 23000, 0], ['Passat', 1973, 2022, 'sedan', 28000, 0], ['Tiguan', 2008, 2026, 'suv', 30000, 0], ['Atlas', 2018, 2026, 'suv', 40000, 0], ['ID.4', 2021, 2026, 'ev', 40000, 1], ['Microbus', 1950, 1979, 'van', 30000, 0, 2]],
  'Volvo': [['240', 1975, 1993, 'sedan', 25000, 0, 1], ['S60', 2001, 2026, 'sedan', 45000, 1], ['XC90', 2003, 2026, 'suv', 60000, 1], ['P1800', 1961, 1973, 'coupe', 40000, 1, 2]],
};

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
export const MAKE_LIST = Object.keys(MAKES).sort();
const PALETTE = ['#c8102e', '#0d0d0f', '#f2f2f2', '#a8b0b8', '#14284b', '#1f7ac2', '#e3c11d', '#0f5132', '#d2560f', '#5b2a86', '#c9b27a', '#3a3d42', '#7b0f1a', '#9fb7c9', '#6a7d5a'];
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

export function catalogId(year, make, model) { return `${year}-${slug(make)}-${slug(model)}`; }

export function priceFor(msrp, year, collector = 0) {
  const age = GAME_YEAR - year;
  let v;
  if (age <= 0) v = msrp;
  else v = msrp * Math.max(0.07, 0.84 * Math.pow(0.9, age - 1));
  if (collector && age >= 20) v = Math.max(v, msrp * (0.25 + 0.45 * collector) * Math.min(1.6, 0.6 + (age - 20) / 25));
  // sub-$1k cars round to $1,500 minimum (title, safety inspection)
  return Math.max(1500, Math.round(v / 100) * 100);
}

const cache = new Map();
export function catalogSpec(id) {
  if (cache.has(id)) return cache.get(id);
  const m = /^(\d{4})-([a-z0-9]+)-([a-z0-9]+)$/.exec(id || '');
  if (!m) return null;
  const year = +m[1];
  const make = MAKE_LIST.find((k) => slug(k) === m[2]); if (!make) return null;
  const row = MAKES[make].find((r) => slug(r[0]) === m[3]); if (!row) return null;
  const [model, y0, y1, cls, msrp, tier = 0, col = 0] = row;
  if (year < y0 || year > y1) return null;
  const C = CLASS[cls];
  const age = GAME_YEAR - year;
  // older engineering is slower; collector muscle cars keep most of their punch
  const era = 1 - Math.min(0.32, Math.max(0, age - 3) * (cls === 'muscle' ? 0.004 : 0.0065));
  const tf = 1 + tier * 0.035;
  let model3d = C.model3d;
  if (make === 'Ferrari') model3d = 'ferrari';
  if (cls === 'super' && make !== 'Ferrari') model3d = 'supercar';
  const spec = {
    id, year, make, model, catalog: true, cls,
    cond: age <= 0 ? 'New' : age >= 25 ? 'Classic' : 'Pre-owned',
    price: priceFor(msrp, year, col), msrp,
    body: C.body, model3d,
    top: +(C.top * tf * era).toFixed(1), accel: +(C.accel * (1 + tier * 0.05) * era).toFixed(1), handling: +(C.handling * (1 + tier * 0.025) * (0.85 + 0.15 * era)).toFixed(2),
    color: PALETTE[hash(make + model) % PALETTE.length],
    len: C.len, wid: C.wid,
  };
  for (const k of ['lux', 'smooth', 'boxy', 'rear', 'wedge']) if (C[k]) spec[k] = true;
  cache.set(id, spec);
  return spec;
}

export function modelsOf(make) { return (MAKES[make] || []).map((r) => ({ model: r[0], from: r[1], to: r[2], cls: r[3] })); }
export function searchCatalog(q, limit = 40) {
  q = (q || '').toLowerCase().trim(); if (!q) return [];
  const yr = /\b(18|19|20)\d{2}\b/.exec(q); const words = q.replace(/\b(18|19|20)\d{2}\b/, '').split(/\s+/).filter(Boolean);
  const out = [];
  for (const make of MAKE_LIST) for (const r of MAKES[make]) {
    const name = (make + ' ' + r[0]).toLowerCase();
    if (!words.every((w) => name.includes(w))) continue;
    const y = yr ? +yr[0] : r[2];
    if (y < r[1] || y > r[2]) continue;
    out.push(catalogSpec(catalogId(y, make, r[0])));
    if (out.length >= limit) return out;
  }
  return out;
}
export const CATALOG_COUNT = MAKE_LIST.reduce((n, k) => n + MAKES[k].reduce((a, r) => a + (r[2] - r[1] + 1), 0), 0);
