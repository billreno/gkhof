/**
 * Archive Room 1 — "The Big Tournament" (Men's & Women's D1 College Cup · U.S. Open Cup).
 * Pure data + layout constants so the Node audit (/workspace/gkh294/audit-room1.mjs) can verify
 * the D1-only filtering, the honest USOC bracket shell, and the exact room geometry.
 *
 * D1 College Cup goalkeeper records pulled ONLY from local sources (read-only):
 *  - Men 1974–2025: /workspace/apply-overnight/out-round4/code-block.txt (Nov 12 2026 "ncaa history"
 *    dataset, window.GK_HISTORY), tournament columns only (National Champion, Runner-Up,
 *    Semifinalists, 1st–4th Seeds). 1974 is the first season after the NCAA split into divisions
 *    (the same source's gap-board notes end the men's programs that left Division I in 1972/73).
 *  - Women 1982–2026: public/data/college-gk-women.json ("National Title (College Cup)" +
 *    "NCAA Tournament Seeds" sections). 1980–81 are AIAW seasons (src/bookcaseCatalog.ts:
 *    yr <= 1981 ? "AIAW" : "NCAA"), so they are not loaded.
 *  - Women entries for schools the same local source marks as not Division I are held back
 *    (see ROOM1_D1_HELD_BACK). Colorado College women's soccer is NCAA Division I (verified
 *    Dec 25 2026), so its entries are loaded; only CC's other sports are Division III / SCAC.
 * No scores, conferences, All-Region labels or other fields are invented; none are structured
 * fields in the sources.
 *
 * U.S. Open Cup: no structured local bracket dataset exists on the box, so the bracket is a
 * shell (rounds only) labelled as awaiting import. Zero teams, scores, winners or keepers.
 */

export type Room1Gender = "men" | "women";
export type Room1Role =
  | "National Champion"
  | "Runner-Up"
  | "Semifinalist"
  | "1st Seed"
  | "2nd Seed"
  | "3rd Seed"
  | "4th Seed";

export interface Room1CollegeRecord {
  gender: Room1Gender;
  year: number;
  role: Room1Role;
  keeper: string;
  school: string;
}

type Row = readonly [Room1Gender, number, Room1Role, string, string];

const ROWS: readonly Row[] = [
  ["men", 1974, "National Champion", "Trevor Leiba", "Howard"],
  ["men", 1974, "Runner-Up", "Rob Vallero", "St. Louis"],
  ["men", 1974, "Semifinalist", "Keith Van Eron", "Hartwick"],
  ["men", 1974, "Semifinalist", "Fred Decker", "UCLA"],
  ["men", 1974, "1st Seed", "Trevor Leiba", "Howard"],
  ["men", 1974, "2nd Seed", "Fred Decker", "UCLA"],
  ["men", 1974, "3rd Seed", "Rob Vallero", "St. Louis"],
  ["men", 1974, "4th Seed", "Terrance McSherry", "UConn"],
  ["men", 1975, "National Champion", "Peter Arnautoff", "San Francisco"],
  ["men", 1975, "National Champion", "Salvador Diaz", "San Francisco"],
  ["men", 1975, "Runner-Up", "Bob Robson", "SIUE"],
  ["men", 1975, "Semifinalist", "Dave Flaschen", "Brown"],
  ["men", 1975, "Semifinalist", "Trevor Leiba", "Howard"],
  ["men", 1975, "1st Seed", "Peter Arnautoff", "San Francisco"],
  ["men", 1975, "1st Seed", "Salvador Diaz", "San Francisco"],
  ["men", 1975, "2nd Seed", "Bob Robson", "SIUE"],
  ["men", 1975, "3rd Seed", "Marc Charpentier", "Philadelphia Textile"],
  ["men", 1975, "4th Seed", "Dan Mackesey", "Cornell"],
  ["men", 1976, "National Champion", "Peter Arnautoff", "San Francisco"],
  ["men", 1976, "Runner-Up", "Cary Feld", "Indiana"],
  ["men", 1976, "Semifinalist", "Keith Van Eron", "Hartwick"],
  ["men", 1976, "Semifinalist", "Dennis Carrington", "Clemson"],
  ["men", 1976, "1st Seed", "Cary Feld", "Indiana"],
  ["men", 1976, "2nd Seed", "Dennis Carrington", "Clemson"],
  ["men", 1976, "3rd Seed", "Peter Arnautoff", "San Francisco"],
  ["men", 1976, "4th Seed", "Keith Van Eron", "Hartwick"],
  ["men", 1977, "National Champion", "Aly Anderson", "Hartwick"],
  ["men", 1977, "Runner-Up", "Peter Arnautoff", "San Francisco"],
  ["men", 1977, "Semifinalist", "Bob Robson", "SIUE"],
  ["men", 1977, "Semifinalist", "Ted Von Gerichten", "Brown"],
  ["men", 1977, "1st Seed", "Aly Anderson", "Hartwick"],
  ["men", 1977, "2nd Seed", "Cary Feld", "Indiana"],
  ["men", 1977, "3rd Seed", "Peter Arnautoff", "San Francisco"],
  ["men", 1977, "4th Seed", "John Bruens", "Clemson"],
  ["men", 1978, "National Champion", "Peter Arnautoff", "San Francisco"],
  ["men", 1978, "National Champion", "Andy Fry", "San Francisco"],
  ["men", 1978, "Runner-Up", "John Putna", "Indiana"],
  ["men", 1978, "Semifinalist", "Bill Finneyfrock", "Clemson"],
  ["men", 1978, "Semifinalist", "Dave Specter", "Philadelphia Textile"],
  ["men", 1978, "1st Seed", "Peter Arnautoff", "San Francisco"],
  ["men", 1978, "1st Seed", "Andy Fry", "San Francisco"],
  ["men", 1978, "2nd Seed", "John Putna", "Indiana"],
  ["men", 1978, "3rd Seed", "Dave Specter", "Philadelphia Textile"],
  ["men", 1978, "4th Seed", "Bill Finneyfrock", "Clemson"],
  ["men", 1979, "National Champion", "Ed Gettemeier", "SIUE"],
  ["men", 1979, "Runner-Up", "John Bruens", "Clemson"],
  ["men", 1979, "Runner-Up", "Bill Finneyfrock", "Clemson"],
  ["men", 1979, "Semifinalist", "Angelo Nickas", "Penn State"],
  ["men", 1979, "Semifinalist", "John McElaney", "Columbia"],
  ["men", 1979, "1st Seed", "Andy Fry", "San Francisco"],
  ["men", 1979, "2nd Seed", "John Bruens", "Clemson"],
  ["men", 1979, "2nd Seed", "Bill Finneyfrock", "Clemson"],
  ["men", 1979, "3rd Seed", "John McElaney", "Columbia"],
  ["men", 1979, "4th Seed", "John Putna", "Indiana"],
  ["men", 1980, "National Champion", "Andre Schwietzer", "San Francisco"],
  ["men", 1980, "Runner-Up", "Roger Wicker", "Indiana"],
  ["men", 1980, "Semifinalist", "Kevin Hunt", "Alabama A&M"],
  ["men", 1980, "Semifinalist", "Aly Anderson", "Hartwick"],
  ["men", 1980, "1st Seed", "Andre Schwietzer", "San Francisco"],
  ["men", 1980, "2nd Seed", "James Renehan", "UConn"],
  ["men", 1980, "3rd Seed", "Michael Hughes", "Philadelphia Textile"],
  ["men", 1980, "4th Seed", "Kevin Hunt", "Alabama A&M"],
  ["men", 1981, "National Champion", "James Renehan", "UConn"],
  ["men", 1981, "Runner-Up", "Kevin Hunt", "Alabama A&M"],
  ["men", 1981, "Semifinalist", "Eric Hartman", "Eastern Illinois"],
  ["men", 1981, "Semifinalist", "Michael Hughes", "Philadelphia Textile"],
  ["men", 1981, "1st Seed", "Sean Burke", "Clemson"],
  ["men", 1981, "2nd Seed", "Aram Kardzair", "San Francisco"],
  ["men", 1981, "3rd Seed", "Andy Touros", "LIU Brooklyn"],
  ["men", 1981, "4th Seed", "Roger Wicker", "Indiana"],
  ["men", 1982, "National Champion", "Chris Peterson", "Indiana"],
  ["men", 1982, "Runner-Up", "Pat Johnston", "Duke"],
  ["men", 1982, "Semifinalist", "Tony Pierce", "UConn"],
  ["men", 1982, "Semifinalist", "Ed Gettemeier", "SIUE"],
  ["men", 1982, "1st Seed", "Pat Johnston", "Duke"],
  ["men", 1982, "2nd Seed", "Aram Kardzair", "San Francisco"],
  ["men", 1982, "3rd Seed", "Chris Peterson", "Indiana"],
  ["men", 1982, "4th Seed", "Sekou Gomez", "LIU Brooklyn"],
  ["men", 1983, "National Champion", "Chris Peterson", "Indiana"],
  ["men", 1983, "Runner-Up", "Gary Escher", "Columbia"],
  ["men", 1983, "Semifinalist", "Steve Baer", "Virginia"],
  ["men", 1983, "Semifinalist", "Andrew Pantason", "UConn"],
  ["men", 1983, "1st Seed", "Gary Escher", "Columbia"],
  ["men", 1983, "2nd Seed", "Eric Hartman", "Eastern Illinois"],
  ["men", 1983, "3rd Seed", "Tim Harris", "UCLA"],
  ["men", 1983, "4th Seed", "Pat Johnston", "Duke"],
  ["men", 1984, "National Champion", "Tim Genovese", "Clemson"],
  ["men", 1984, "Runner-Up", "Bruce Killough", "Indiana"],
  ["men", 1984, "Semifinalist", "Michael Harrison", "Hartwick"],
  ["men", 1984, "Semifinalist", "David Vanole", "UCLA"],
  ["men", 1984, "1st Seed", "Bruce Killough", "Indiana"],
  ["men", 1984, "2nd Seed", "Keith Lenert", "Virginia"],
  ["men", 1984, "3rd Seed", "David Vanole", "UCLA"],
  ["men", 1984, "4th Seed", "Gary Escher", "Columbia"],
  ["men", 1985, "National Champion", "David Vanole", "UCLA"],
  ["men", 1985, "Runner-Up", "Steve Giordano", "American"],
  ["men", 1985, "Semifinalist", "Michael Harrison", "Hartwick"],
  ["men", 1985, "Semifinalist", "Jon Halliwill", "Evansville"],
  ["men", 1985, "1st Seed", "Jon Halliwill", "Evansville"],
  ["men", 1985, "2nd Seed", "Warren Lipka", "South Carolina"],
  ["men", 1985, "3rd Seed", "Michael Harrison", "Hartwick"],
  ["men", 1985, "4th Seed", "Harry Fields", "UNLV"],
  ["men", 1986, "National Champion", "Mark Dodd", "Duke"],
  ["men", 1986, "Runner-Up", "David Zupko", "Akron"],
  ["men", 1986, "Semifinalist", "Stephen Hall", "Harvard"],
  ["men", 1986, "Semifinalist", "Mark Dougherty", "Fresno State"],
  ["men", 1986, "1st Seed", "Anton Nistl", "UCLA"],
  ["men", 1986, "2nd Seed", "Bob Willen", "Virginia"],
  ["men", 1986, "3rd Seed", "Ricardo Aguilera", "LIU Brooklyn"],
  ["men", 1986, "4th Seed", "Jon Halliwill", "Evansville"],
  ["men", 1987, "National Champion", "Roberto Marinaro", "Clemson"],
  ["men", 1987, "Runner-Up", "Felipe Hernandez", "San Diego State"],
  ["men", 1987, "Semifinalist", "Stephen Hall", "Harvard"],
  ["men", 1987, "Semifinalist", "Darren Royer", "UNC"],
  ["men", 1987, "1st Seed", "Charles Arndt", "South Carolina"],
  ["men", 1987, "2nd Seed", "Stephen Hall", "Harvard"],
  ["men", 1987, "3rd Seed", "Danny Anderson", "UNLV"],
  ["men", 1987, "4th Seed", "Juergen Sommer", "Indiana"],
  ["men", 1988, "National Champion", "Juergen Sommer", "Indiana"],
  ["men", 1988, "Runner-Up", "Shaka Hislop", "Howard"],
  ["men", 1988, "Semifinalist", "Charles Arndt", "South Carolina"],
  ["men", 1988, "Semifinalist", "Kasey Keller", "Portland"],
  ["men", 1988, "1st Seed", "Kasey Keller", "Portland"],
  ["men", 1988, "2nd Seed", "Shaka Hislop", "Howard"],
  ["men", 1988, "3rd Seed", "Kevin Johnston", "St. Louis"],
  ["men", 1988, "4th Seed", "Juergen Sommer", "Indiana"],
  ["men", 1989, "National Champion", "Tony Meola", "Virginia"],
  ["men", 1989, "National Champion", "Eric Yamamoto", "Santa Clara"],
  ["men", 1989, "Semifinalist", "Juergen Sommer", "Indiana"],
  ["men", 1989, "Semifinalist", "David Barrueta", "Rutgers"],
  ["men", 1989, "1st Seed", "David Barrueta", "Rutgers"],
  ["men", 1989, "2nd Seed", "Eric Yamamoto", "Santa Clara"],
  ["men", 1989, "3rd Seed", "Juergen Sommer", "Indiana"],
  ["men", 1989, "4th Seed", "Tony Meola", "Virginia"],
  ["men", 1990, "National Champion", "Brad Friedel", "UCLA"],
  ["men", 1990, "Runner-Up", "Bill Andracki", "Rutgers"],
  ["men", 1990, "Semifinalist", "Trey Harrington", "Evansville"],
  ["men", 1990, "Semifinalist", "David Allred", "NC State"],
  ["men", 1990, "1st Seed", "Bill Andracki", "Rutgers"],
  ["men", 1990, "2nd Seed", "Brad Friedel", "UCLA"],
  ["men", 1990, "3rd Seed", "Watson Jennison", "UNC"],
  ["men", 1990, "4th Seed", "Trey Harrington", "Evansville"],
  ["men", 1991, "National Champion", "Jeff Causey", "Virginia"],
  ["men", 1991, "Runner-Up", "Kevin Rueda", "Santa Clara"],
  ["men", 1991, "Semifinalist", "Shaun Fogarty", "St. Louis"],
  ["men", 1991, "Semifinalist", "Jay Zaber", "St. Louis"],
  ["men", 1991, "Semifinalist", "Andre Luciano", "Indiana"],
  ["men", 1991, "1st Seed", "Jeff Causey", "Virginia"],
  ["men", 1991, "2nd Seed", "Andre Luciano", "Indiana"],
  ["men", 1991, "3rd Seed", "Brad Friedel", "UCLA"],
  ["men", 1991, "4th Seed", "Jay Zaber", "St. Louis"],
  ["men", 1992, "National Champion", "Jeff Causey", "Virginia"],
  ["men", 1992, "Runner-Up", "Scott Garlick", "San Diego"],
  ["men", 1992, "Semifinalist", "Garth Lagerwey", "Duke"],
  ["men", 1992, "Semifinalist", "Alex Deegan", "Davidson"],
  ["men", 1992, "1st Seed", "Jeff Causey", "Virginia"],
  ["men", 1992, "2nd Seed", "Watson Jennison", "UNC"],
  ["men", 1992, "3rd Seed", "Brad Friedel", "UCLA"],
  ["men", 1992, "4th Seed", "Kevin Doyle", "Creighton"],
  ["men", 1993, "National Champion", "Jeff Causey", "Virginia"],
  ["men", 1993, "Runner-Up", "David Turner", "South Carolina"],
  ["men", 1993, "Semifinalist", "Mike Ammann", "Cal State Fullerton"],
  ["men", 1993, "Semifinalist", "Robert Pawloski", "Princeton"],
  ["men", 1993, "1st Seed", "Scott Coufal", "Indiana"],
  ["men", 1993, "2nd Seed", "Jaro Zawislan", "Clemson"],
  ["men", 1993, "3rd Seed", "Chris Snitko", "UCLA"],
  ["men", 1993, "4th Seed", "Jon Urbom", "St. John's"],
  ["men", 1994, "National Champion", "Mark Peters", "Virginia"],
  ["men", 1994, "Runner-Up", "Scott Coufal", "Indiana"],
  ["men", 1994, "Semifinalist", "Steve Widdowson", "Rutgers"],
  ["men", 1994, "Semifinalist", "Chris Snitko", "UCLA"],
  ["men", 1994, "1st Seed", "Scott Coufal", "Indiana"],
  ["men", 1994, "2nd Seed", "Robert Forde", "Boston"],
  ["men", 1994, "3rd Seed", "Mark Peters", "Virginia"],
  ["men", 1994, "4th Seed", "Jon Busch", "Charlotte"],
  ["men", 1995, "National Champion", "Todd Wilson", "Wisconsin"],
  ["men", 1995, "National Champion", "Jon Belskis", "Wisconsin"],
  ["men", 1995, "Runner-Up", "John Morton", "Duke"],
  ["men", 1995, "Semifinalist", "Yuri Sagatov", "Virginia"],
  ["men", 1995, "Semifinalist", "Todd Lawton", "Portland"],
  ["men", 1995, "1st Seed", "Yuri Sagatov", "Virginia"],
  ["men", 1995, "2nd Seed", "Tom Presthus", "SMU"],
  ["men", 1995, "3rd Seed", "Chris Snitko", "UCLA"],
  ["men", 1995, "4th Seed", "John Mills", "South Carolina"],
  ["men", 1996, "National Champion", "Dani Braga", "St. John's"],
  ["men", 1996, "Runner-Up", "Sal Fontana", "FIU"],
  ["men", 1996, "Semifinalist", "Jon Epperson", "Creighton"],
  ["men", 1996, "Semifinalist", "Jon Busch", "Charlotte"],
  ["men", 1996, "1st Seed", "Bill May", "Washington"],
  ["men", 1996, "2nd Seed", "Sal Fontana", "FIU"],
  ["men", 1996, "3rd Seed", "Brad Shumate", "UNC Greensboro"],
  ["men", 1996, "4th Seed", "Adin Brown", "William & Mary"],
  ["men", 1997, "National Champion", "Matt Reis", "UCLA"],
  ["men", 1997, "Runner-Up", "Brock Yetso", "Virginia"],
  ["men", 1997, "Semifinalist", "TJ Hannig", "Indiana"],
  ["men", 1997, "Semifinalist", "Casey Klipfel", "St. Louis"],
  ["men", 1997, "1st Seed", "TJ Hannig", "Indiana"],
  ["men", 1997, "2nd Seed", "Brock Yetso", "Virginia"],
  ["men", 1997, "3rd Seed", "Aaron Sockwell", "SMU"],
  ["men", 1997, "4th Seed", "Henry Ring", "South Carolina"],
  ["men", 1998, "National Champion", "TJ Hannig", "Indiana"],
  ["men", 1998, "Runner-Up", "Adam Zapala", "Stanford"],
  ["men", 1998, "Semifinalist", "David Alexander", "Santa Clara"],
  ["men", 1998, "Semifinalist", "Christian Lewis", "Maryland"],
  ["men", 1998, "1st Seed", "Josh Campbell", "Clemson"],
  ["men", 1998, "2nd Seed", "Brock Yetso", "Virginia"],
  ["men", 1998, "3rd Seed", "Atli Knutsson", "Duke"],
  ["men", 1998, "4th Seed", "Peter van de Ven", "Washington"],
  ["men", 1999, "National Champion", "TJ Hannig", "Indiana"],
  ["men", 1999, "Runner-Up", "Rusty Johnson", "Santa Clara"],
  ["men", 1999, "Semifinalist", "Matt Chavlovich", "UConn"],
  ["men", 1999, "Semifinalist", "Nick Rimando", "UCLA"],
  ["men", 1999, "1st Seed", "Jeff Haywood", "Duke"],
  ["men", 1999, "2nd Seed", "TJ Hannig", "Indiana"],
  ["men", 1999, "3rd Seed", "Paul Nagy", "St. Louis"],
  ["men", 1999, "4th Seed", "Matt Chavlovich", "UConn"],
  ["men", 2000, "National Champion", "Bryheem Hancock", "UConn"],
  ["men", 2000, "Runner-Up", "Mike Gabb", "Creighton"],
  ["men", 2000, "Semifinalist", "Colin Rogers", "Indiana"],
  ["men", 2000, "Semifinalist", "TJ Hannig", "Indiana"],
  ["men", 2000, "Semifinalist", "Byron Foss", "SMU"],
  ["men", 2000, "1st Seed", "Michael Ueltschey", "UNC"],
  ["men", 2000, "2nd Seed", "Doug Warren", "Clemson"],
  ["men", 2000, "3rd Seed", "Adam Zapala", "Stanford"],
  ["men", 2000, "4th Seed", "Justin Neerhof", "San Diego"],
  ["men", 2001, "National Champion", "Michael Ueltschey", "UNC"],
  ["men", 2001, "Runner-Up", "Colin Rogers", "Indiana"],
  ["men", 2001, "Semifinalist", "Guy Hertz", "St. John's"],
  ["men", 2001, "Semifinalist", "Andrew Terris", "Stanford"],
  ["men", 2001, "1st Seed", "Byron Foss", "SMU"],
  ["men", 2001, "2nd Seed", "David Comfort", "Virginia"],
  ["men", 2001, "3rd Seed", "Andrew Terris", "Stanford"],
  ["men", 2001, "4th Seed", "Colin Rogers", "Indiana"],
  ["men", 2002, "National Champion", "Zach Wells", "UCLA"],
  ["men", 2002, "Runner-Up", "Robby Fulton", "Stanford"],
  ["men", 2002, "Semifinalist", "Noah Palmer", "Maryland"],
  ["men", 2002, "Semifinalist", "Mike Gabb", "Creighton"],
  ["men", 2002, "1st Seed", "Will Hesmer", "Wake Forest"],
  ["men", 2002, "2nd Seed", "Noah Palmer", "Maryland"],
  ["men", 2002, "3rd Seed", "Zach Wells", "UCLA"],
  ["men", 2002, "4th Seed", "Bill Gaudette", "St. John's"],
  ["men", 2003, "National Champion", "Jay Nolly", "Indiana"],
  ["men", 2003, "Runner-Up", "Bill Gaudette", "St. John's"],
  ["men", 2003, "Semifinalist", "Steve Cronin", "Santa Clara"],
  ["men", 2003, "Semifinalist", "Noah Palmer", "Maryland"],
  ["men", 2003, "1st Seed", "Zach Wells", "UCLA"],
  ["men", 2003, "2nd Seed", "Noah Palmer", "Maryland"],
  ["men", 2003, "3rd Seed", "Will Hesmer", "Wake Forest"],
  ["men", 2003, "4th Seed", "Ford Williams", "UNC"],
  ["men", 2003, "4th Seed", "Justin Hughes", "UNC"],
  ["men", 2004, "National Champion", "Jay Nolly", "Indiana"],
  ["men", 2004, "Runner-Up", "Dan Kennedy", "UC Santa Barbara"],
  ["men", 2004, "Semifinalist", "Justin Trowbridge", "Duke"],
  ["men", 2004, "Semifinalist", "Noah Palmer", "Maryland"],
  ["men", 2004, "1st Seed", "Brian Edwards", "Wake Forest"],
  ["men", 2004, "2nd Seed", "Jay Nolly", "Indiana"],
  ["men", 2004, "3rd Seed", "Noah Palmer", "Maryland"],
  ["men", 2004, "4th Seed", "Ryan Burke", "Virginia"],
  ["men", 2005, "National Champion", "Chris Seitz", "Maryland"],
  ["men", 2005, "Runner-Up", "Mike Graczyk", "New Mexico"],
  ["men", 2005, "Semifinalist", "Matt Wideman", "SMU"],
  ["men", 2005, "Semifinalist", "Phil Marfuggi", "Clemson"],
  ["men", 2005, "1st Seed", "Chris Seitz", "Maryland"],
  ["men", 2005, "2nd Seed", "Mike Graczyk", "New Mexico"],
  ["men", 2005, "3rd Seed", "Chris Munroe", "Indiana"],
  ["men", 2005, "4th Seed", "Justin Hughes", "UNC"],
  ["men", 2006, "National Champion", "Kyle Reynish", "UC Santa Barbara"],
  ["men", 2006, "Runner-Up", "Eric Reed", "UCLA"],
  ["men", 2006, "Semifinalist", "Ryan Burke", "Virginia"],
  ["men", 2006, "Semifinalist", "Brian Edwards", "Wake Forest"],
  ["men", 2006, "1st Seed", "Justin Papadakis", "Duke"],
  ["men", 2006, "2nd Seed", "Brian Edwards", "Wake Forest"],
  ["men", 2006, "3rd Seed", "Matt Wideman", "SMU"],
  ["men", 2006, "4th Seed", "Ryan Burke", "Virginia"],
  ["men", 2007, "National Champion", "Brian Edwards", "Wake Forest"],
  ["men", 2007, "Runner-Up", "Casey Latchem", "Ohio State"],
  ["men", 2007, "Semifinalist", "Zack Simmons", "UMass"],
  ["men", 2007, "Semifinalist", "Markus Aigner", "Virginia Tech"],
  ["men", 2007, "1st Seed", "Chris Brown", "Boston College"],
  ["men", 2007, "2nd Seed", "Brian Edwards", "Wake Forest"],
  ["men", 2007, "3rd Seed", "Josh Ford", "UConn"],
  ["men", 2007, "4th Seed", "Chay Cain", "Indiana"],
  ["men", 2008, "National Champion", "Zac MacMath", "Maryland"],
  ["men", 2008, "Runner-Up", "Brooks Haggerty", "UNC"],
  ["men", 2008, "Semifinalist", "Akira Fitzgerald", "Wake Forest"],
  ["men", 2008, "Semifinalist", "Neal Kitson", "St. John's"],
  ["men", 2008, "1st Seed", "Akira Fitzgerald", "Wake Forest"],
  ["men", 2008, "2nd Seed", "Zac MacMath", "Maryland"],
  ["men", 2008, "3rd Seed", "Neal Kitson", "St. John's"],
  ["men", 2008, "4th Seed", "Avery Steinlage", "Michigan State"],
  ["men", 2009, "National Champion", "Diego Restrepo", "Virginia"],
  ["men", 2009, "Runner-Up", "David Meves", "Akron"],
  ["men", 2009, "Semifinalist", "Akira Fitzgerald", "Wake Forest"],
  ["men", 2009, "Semifinalist", "Brooks Haggerty", "UNC"],
  ["men", 2009, "1st Seed", "David Meves", "Akron"],
  ["men", 2009, "2nd Seed", "Diego Restrepo", "Virginia"],
  ["men", 2009, "3rd Seed", "Akira Fitzgerald", "Wake Forest"],
  ["men", 2009, "4th Seed", "Matt Lampson", "Ohio State"],
  ["men", 2010, "National Champion", "David Meves", "Akron"],
  ["men", 2010, "Runner-Up", "Andre Boudreux", "Louisville"],
  ["men", 2010, "Semifinalist", "Scott Goodwin", "UNC"],
  ["men", 2010, "Semifinalist", "Chris Blais", "Michigan"],
  ["men", 2010, "1st Seed", "Andre Boudreux", "Louisville"],
  ["men", 2010, "2nd Seed", "Zac MacMath", "Maryland"],
  ["men", 2010, "3rd Seed", "David Meves", "Akron"],
  ["men", 2010, "4th Seed", "Scott Goodwin", "UNC"],
  ["men", 2011, "National Champion", "Scott Goodwin", "UNC"],
  ["men", 2011, "Runner-Up", "Klay Davis", "Charlotte"],
  ["men", 2011, "Semifinalist", "Brian Rowe", "UCLA"],
  ["men", 2011, "Semifinalist", "Brian Holt", "Creighton"],
  ["men", 2011, "1st Seed", "Scott Goodwin", "UNC"],
  ["men", 2011, "2nd Seed", "Brian Holt", "Creighton"],
  ["men", 2011, "3rd Seed", "Andre Blake", "UConn"],
  ["men", 2011, "4th Seed", "Justin Luthy", "Boston College"],
  ["men", 2012, "National Champion", "Luis Soffner", "Indiana"],
  ["men", 2012, "Runner-Up", "Tomas Gomez", "Georgetown"],
  ["men", 2012, "Semifinalist", "Jeff Gal", "Creighton"],
  ["men", 2012, "Semifinalist", "Keith Cardona", "Maryland"],
  ["men", 2012, "1st Seed", "Will Walsh", "Notre Dame"],
  ["men", 2012, "1st Seed", "Pat Wall", "Notre Dame"],
  ["men", 2012, "2nd Seed", "Keith Cardona", "Maryland"],
  ["men", 2012, "3rd Seed", "Tomas Gomez", "Georgetown"],
  ["men", 2012, "4th Seed", "Andre Blake", "UConn"],
  ["men", 2013, "National Champion", "Pat Wall", "Notre Dame"],
  ["men", 2013, "Runner-Up", "Zack Steffen", "Maryland"],
  ["men", 2013, "Semifinalist", "Calle Brown", "Virginia"],
  ["men", 2013, "Semifinalist", "Michael Lisch", "New Mexico"],
  ["men", 2013, "1st Seed", "Earl Edwards", "UCLA"],
  ["men", 2013, "2nd Seed", "Ryan Herman", "Washington"],
  ["men", 2013, "2nd Seed", "Spencer Richey", "Washington"],
  ["men", 2013, "3rd Seed", "Pat Wall", "Notre Dame"],
  ["men", 2013, "4th Seed", "Justin Taillole", "California"],
  ["men", 2014, "National Champion", "Calle Brown", "Virginia"],
  ["men", 2014, "Runner-Up", "Earl Edwards", "UCLA"],
  ["men", 2014, "Semifinalist", "Billy Heavner", "UMBC"],
  ["men", 2014, "Semifinalist", "Keasel Broome", "Providence"],
  ["men", 2014, "1st Seed", "Pat Wall", "Notre Dame"],
  ["men", 2014, "2nd Seed", "Earl Edwards", "UCLA"],
  ["men", 2014, "3rd Seed", "Zach Bennett", "Michigan State"],
  ["men", 2014, "4th Seed", "Zack Steffen", "Maryland"],
  ["men", 2015, "National Champion", "Andrew Epstein", "Stanford"],
  ["men", 2015, "Runner-Up", "Andrew Tarbell", "Clemson"],
  ["men", 2015, "Semifinalist", "Jake Fenlason", "Akron"],
  ["men", 2015, "Semifinalist", "Hendrik Hilpert", "Syracuse"],
  ["men", 2015, "1st Seed", "Alec Ferrell", "Wake Forest"],
  ["men", 2015, "2nd Seed", "Andrew Tarbell", "Clemson"],
  ["men", 2015, "3rd Seed", "JT Marcinkowski", "Georgetown"],
  ["men", 2015, "4th Seed", "Jake Fenlason", "Akron"],
  ["men", 2016, "National Champion", "Andrew Epstein", "Stanford"],
  ["men", 2016, "Runner-Up", "Alec Ferrell", "Wake Forest"],
  ["men", 2016, "Semifinalist", "James Pyle", "UNC"],
  ["men", 2016, "Semifinalist", "Nick Gardner", "Denver"],
  ["men", 2016, "1st Seed", "Cody Niedermeier", "Maryland"],
  ["men", 2016, "2nd Seed", "Alec Ferrell", "Wake Forest"],
  ["men", 2016, "3rd Seed", "Ximo Miralles", "Clemson"],
  ["men", 2016, "4th Seed", "Stefan Cleveland", "Louisville"],
  ["men", 2017, "National Champion", "Nico Corti", "Stanford"],
  ["men", 2017, "Runner-Up", "Trey Muse", "Indiana"],
  ["men", 2017, "Semifinalist", "Ben Lundt", "Akron"],
  ["men", 2017, "Semifinalist", "James Pyle", "UNC"],
  ["men", 2017, "1st Seed", "Andreu Cases Mundet", "Wake Forest"],
  ["men", 2017, "2nd Seed", "Trey Muse", "Indiana"],
  ["men", 2017, "3rd Seed", "James Pyle", "UNC"],
  ["men", 2017, "4th Seed", "Jake Gelnovatch", "Louisville"],
  ["men", 2018, "National Champion", "Dayne St. Clair", "Maryland"],
  ["men", 2018, "Runner-Up", "Ben Lundt", "Akron"],
  ["men", 2018, "Semifinalist", "Trey Muse", "Indiana"],
  ["men", 2018, "Semifinalist", "Jimmy Hague", "Michigan State"],
  ["men", 2018, "1st Seed", "Andreu Cases Mundet", "Wake Forest"],
  ["men", 2018, "2nd Seed", "Trey Muse", "Indiana"],
  ["men", 2018, "3rd Seed", "Enrique Facusse", "Kentucky"],
  ["men", 2018, "4th Seed", "Jake Gelnovatch", "Louisville"],
  ["men", 2019, "National Champion", "Tomas Romero", "Georgetown"],
  ["men", 2019, "National Champion", "Giannis Nikopolidis", "Georgetown"],
  ["men", 2019, "Runner-Up", "Colin Shutler", "Virginia"],
  ["men", 2019, "Semifinalist", "Andrew Pannenberg", "Wake Forest"],
  ["men", 2019, "Semifinalist", "Andrew Thomas", "Stanford"],
  ["men", 2019, "1st Seed", "Colin Shutler", "Virginia"],
  ["men", 2019, "2nd Seed", "George Marks", "Clemson"],
  ["men", 2019, "3rd Seed", "Tomas Romero", "Georgetown"],
  ["men", 2019, "3rd Seed", "Giannis Nikopolidis", "Georgetown"],
  ["men", 2019, "4th Seed", "Andrew Pannenberg", "Wake Forest"],
  ["men", 2020, "National Champion", "Oliver Semmle", "Marshall"],
  ["men", 2020, "Runner-Up", "Roman Celentano", "Indiana"],
  ["men", 2020, "Semifinalist", "Alec Smir", "UNC"],
  ["men", 2020, "Semifinalist", "Nico Campuzano", "Pittsburgh"],
  ["men", 2020, "1st Seed", "George Marks", "Clemson"],
  ["men", 2020, "2nd Seed", "Nico Campuzano", "Pittsburgh"],
  ["men", 2020, "3rd Seed", "Roman Celentano", "Indiana"],
  ["men", 2020, "4th Seed", "Andrew Thomas", "Stanford"],
  ["men", 2021, "National Champion", "George Marks", "Clemson"],
  ["men", 2021, "Runner-Up", "Sam Fowler", "Washington"],
  ["men", 2021, "Semifinalist", "Bryan Dowd", "Notre Dame"],
  ["men", 2021, "Semifinalist", "Giannis Nikopolidis", "Georgetown"],
  ["men", 2021, "1st Seed", "Adrian Fernandez", "Oregon State"],
  ["men", 2021, "2nd Seed", "Sam Fowler", "Washington"],
  ["men", 2021, "3rd Seed", "Giannis Nikopolidis", "Georgetown"],
  ["men", 2021, "4th Seed", "Bryan Dowd", "Notre Dame"],
  ["men", 2022, "National Champion", "Russell Shealy", "Syracuse"],
  ["men", 2022, "Runner-Up", "JT Harms", "Indiana"],
  ["men", 2022, "Semifinalist", "Paul Kruse", "Creighton"],
  ["men", 2022, "Semifinalist", "Joe van der Sar", "Pittsburgh"],
  ["men", 2022, "1st Seed", "Casper Mols", "Kentucky"],
  ["men", 2022, "2nd Seed", "Sam Fowler", "Washington"],
  ["men", 2022, "2nd Seed", "Jadon Bowton", "Washington"],
  ["men", 2022, "3rd Seed", "Russell Shealy", "Syracuse"],
  ["men", 2022, "4th Seed", "Holden Brown", "Virginia"],
  ["men", 2023, "National Champion", "Joseph Andema", "Clemson"],
  ["men", 2023, "Runner-Up", "Bryan Dowd", "Notre Dame"],
  ["men", 2023, "Semifinalist", "Jackson Lee", "West Virginia"],
  ["men", 2023, "Semifinalist", "Luis Castillo", "Oregon State"],
  ["men", 2023, "1st Seed", "Gabriel Perrotta", "Marshall"],
  ["men", 2023, "2nd Seed", "Bryan Dowd", "Notre Dame"],
  ["men", 2023, "3rd Seed", "Andrew Cordes", "UNC"],
  ["men", 2023, "4th Seed", "Ryan Schewe", "Georgetown"],
  ["men", 2024, "National Champion", "Niklas Herceg", "Vermont"],
  ["men", 2024, "Runner-Up", "Aleksa Janjic", "Marshall"],
  ["men", 2024, "Runner-Up", "Dan Rose", "Marshall"],
  ["men", 2024, "Semifinalist", "Max Trejo", "Ohio State"],
  ["men", 2024, "Semifinalist", "Isaac Nehme", "Denver"],
  ["men", 2024, "1st Seed", "Max Trejo", "Ohio State"],
  ["men", 2024, "2nd Seed", "Cabral Carter", "Pittsburgh"],
  ["men", 2024, "3rd Seed", "Isaac Nehme", "Denver"],
  ["men", 2024, "4th Seed", "Tenzing Manske", "Georgetown"],
  ["men", 2025, "National Champion", "Jadon Bowton", "Washington"],
  ["men", 2025, "Runner-Up", "Logan Erb", "NC State"],
  ["men", 2025, "Semifinalist", "Ivan Horvat", "Furman"],
  ["men", 2025, "Semifinalist", "Jeremi Abonnel", "St. Louis"],
  ["men", 2025, "1st Seed", "Niklas Herceg", "Vermont"],
  ["men", 2025, "2nd Seed", "Casper Mols", "Virginia"],
  ["men", 2025, "3rd Seed", "Andrew Samuels", "Princeton"],
  ["men", 2025, "4th Seed", "Laurin Mack", "Maryland"],
  ["women", 1982, "National Champion", "Marianne Johnson", "UNC"],
  ["women", 1982, "Runner-Up", "Kim Wyant", "UCF"],
  ["women", 1982, "Semifinalist", "Sue O'Hare", "UConn"],
  ["women", 1982, "1st Seed", "Sue O'Hare", "UConn"],
  ["women", 1982, "2nd Seed", "Marianne Johnson", "UNC"],
  ["women", 1982, "4th Seed", "Kim Wyant", "UCF"],
  ["women", 1983, "National Champion", "Beth Huber", "UNC"],
  ["women", 1983, "Runner-Up", "Linda Hilberath", "George Mason"],
  ["women", 1983, "Semifinalist", "Jeanne Paul", "UMass"],
  ["women", 1983, "Semifinalist", "Sue O'Hare", "UConn"],
  ["women", 1983, "1st Seed", "Sue O'Hare", "UConn"],
  ["women", 1983, "2nd Seed", "Beth Huber", "UNC"],
  ["women", 1983, "3rd Seed", "Jeanne Paul", "UMass"],
  ["women", 1983, "4th Seed", "Linda Hilberath", "George Mason"],
  ["women", 1984, "National Champion", "Beth Huber", "UNC"],
  ["women", 1984, "Runner-Up", "Sue O'Hare", "UConn"],
  ["women", 1984, "Semifinalist", "Jeanne Paul", "UMass"],
  ["women", 1984, "Semifinalist", "Mary Harvey", "California"],
  ["women", 1984, "1st Seed", "Kathy Kostic", "Brown"],
  ["women", 1984, "2nd Seed", "Beth Huber", "UNC"],
  ["women", 1984, "3rd Seed", "Kim Maslin", "George Mason"],
  ["women", 1984, "4th Seed", "Tracee Whitley", "Harvard"],
  ["women", 1985, "National Champion", "Kim Maslin", "George Mason"],
  ["women", 1985, "Runner-Up", "Kathleen O’Dell", "UNC"],
  ["women", 1985, "Semifinalist", "Jan Holland", "UMass"],
  ["women", 1985, "Semifinalist", "Janine Szpara", "Colorado College"],
  ["women", 1985, "1st Seed", "Jan Holland", "UMass"],
  ["women", 1985, "2nd Seed", "Kathleen O’Dell", "UNC"],
  ["women", 1985, "4th Seed", "Leslie Moore", "Cortland State"],
  ["women", 1986, "National Champion", "Gretchen Zigante (née Gegg)", "UNC"],
  ["women", 1986, "Runner-Up", "Janine Szpara", "Colorado College"],
  ["women", 1986, "Semifinalist", "Kim Maslin", "George Mason"],
  ["women", 1986, "Semifinalist", "Carla DeSantis", "UMass"],
  ["women", 1986, "1st Seed", "Gretchen Zigante (née Gegg)", "UNC"],
  ["women", 1986, "2nd Seed", "Janine Szpara", "Colorado College"],
  ["women", 1986, "3rd Seed", "Carla DeSantis", "UMass"],
  ["women", 1986, "4th Seed", "Kim Maslin", "George Mason"],
  ["women", 1987, "National Champion", "Anne Sherow", "UNC"],
  ["women", 1987, "Runner-Up", "Carla DeSantis", "UMass"],
  ["women", 1987, "Semifinalist", "Linn Gassaway", "California"],
  ["women", 1987, "Semifinalist", "Amy Allman", "UCF"],
  ["women", 1987, "1st Seed", "Anne Sherow", "UNC"],
  ["women", 1987, "2nd Seed", "Carla DeSantis", "UMass"],
  ["women", 1987, "3rd Seed", "Lindsay Brecher", "NC State"],
  ["women", 1987, "4th Seed", "Linn Gassaway", "California"],
  ["women", 1988, "National Champion", "Merridee Proost", "UNC"],
  ["women", 1988, "Runner-Up", "Lindsay Brecher", "NC State"],
  ["women", 1988, "Semifinalist", "Noreen Paris", "California"],
  ["women", 1988, "Semifinalist", "Heather Taggart", "Wisconsin"],
  ["women", 1988, "1st Seed", "Merridee Proost", "UNC"],
  ["women", 1988, "2nd Seed", "Lindsay Brecher", "NC State"],
  ["women", 1988, "3rd Seed", "Janine Szpara", "Colorado College"],
  ["women", 1988, "4th Seed", "Heather Taggart", "Wisconsin"],
  ["women", 1989, "National Champion", "Lori Walker", "UNC"],
  ["women", 1989, "Runner-Up", "Kris Ziets", "Colorado College"],
  ["women", 1989, "Semifinalist", "Lindsay Brecher", "NC State"],
  ["women", 1989, "Semifinalist", "Wendy Johanson", "Santa Clara"],
  ["women", 1989, "1st Seed", "Lori Walker", "UNC"],
  ["women", 1989, "2nd Seed", "Kris Ziets", "Colorado College"],
  ["women", 1989, "3rd Seed", "Wendy Johanson", "Santa Clara"],
  ["women", 1989, "4th Seed", "Kathy Carter", "William & Mary"],
  ["women", 1990, "National Champion", "Merridee Proost", "UNC"],
  ["women", 1990, "Runner-Up", "Wendy Logan", "UConn"],
  ["women", 1990, "Semifinalist", "Kris Ziets", "Colorado College"],
  ["women", 1990, "Semifinalist", "Sue Wall", "Santa Clara"],
  ["women", 1990, "1st Seed", "Merridee Proost", "UNC"],
  ["women", 1990, "2nd Seed", "Andrea Rippe", "Virginia"],
  ["women", 1990, "3rd Seed", "Sue Wall", "Santa Clara"],
  ["women", 1990, "4th Seed", "Heather Taggart", "Wisconsin"],
  ["women", 1991, "National Champion", "Shelley Finger", "UNC"],
  ["women", 1991, "Runner-Up", "Heather Taggart", "Wisconsin"],
  ["women", 1991, "Semifinalist", "Kris Ziets", "Colorado College"],
  ["women", 1991, "Semifinalist", "Sandra Kwitnieski", "Virginia"],
  ["women", 1991, "1st Seed", "Shelley Finger", "UNC"],
  ["women", 1991, "2nd Seed", "Kris Ziets", "Colorado College"],
  ["women", 1991, "3rd Seed", "Heather Taggart", "Wisconsin"],
  ["women", 1991, "4th Seed", "Sandra Kwitnieski", "Virginia"],
  ["women", 1992, "National Champion", "Shelley Finger", "UNC"],
  ["women", 1992, "National Champion", "Tracy Noonan (née Ducar)", "UNC"],
  ["women", 1992, "Runner-Up", "Melissa Carr", "Duke"],
  ["women", 1992, "Semifinalist", "Karen Romero", "Hartford"],
  ["women", 1992, "Semifinalist", "Sue Wall", "Santa Clara"],
  ["women", 1992, "1st Seed", "Shelley Finger", "UNC"],
  ["women", 1992, "1st Seed", "Tracy Noonan (née Ducar)", "UNC"],
  ["women", 1992, "2nd Seed", "Sandra Kwitnieski", "Virginia"],
  ["women", 1992, "3rd Seed", "Karen Romero", "Hartford"],
  ["women", 1992, "4th Seed", "Sue Wall", "Santa Clara"],
  ["women", 1993, "National Champion", "Shelley Finger", "UNC"],
  ["women", 1993, "National Champion", "Tracy Noonan (née Ducar)", "UNC"],
  ["women", 1993, "Runner-Up", "Skye Eddy", "George Mason"],
  ["women", 1993, "Semifinalist", "Briana Scurry", "UMass"],
  ["women", 1993, "Semifinalist", "Leslie Garrard", "Stanford"],
  ["women", 1993, "1st Seed", "Shelley Finger", "UNC"],
  ["women", 1993, "1st Seed", "Tracy Noonan (née Ducar)", "UNC"],
  ["women", 1993, "2nd Seed", "Leslie Garrard", "Stanford"],
  ["women", 1993, "3rd Seed", "Jen Renola", "Notre Dame"],
  ["women", 1993, "4th Seed", "Briana Scurry", "UMass"],
  ["women", 1994, "National Champion", "Tracy Noonan (née Ducar)", "UNC"],
  ["women", 1994, "National Champion", "Shelley Finger", "UNC"],
  ["women", 1994, "Runner-Up", "Jen Renola", "Notre Dame"],
  ["women", 1994, "Semifinalist", "Jill Gelfenbien", "UConn"],
  ["women", 1994, "Semifinalist", "Michelle Voiland", "Portland"],
  ["women", 1994, "1st Seed", "Jen Renola", "Notre Dame"],
  ["women", 1994, "2nd Seed", "Tracy Noonan (née Ducar)", "UNC"],
  ["women", 1994, "2nd Seed", "Shelley Finger", "UNC"],
  ["women", 1994, "3rd Seed", "Jill Gelfenbien", "UConn"],
  ["women", 1994, "4th Seed", "Jen Poehler", "Stanford"],
  ["women", 1995, "National Champion", "Jen Renola", "Notre Dame"],
  ["women", 1995, "Runner-Up", "Erin Fahey", "Portland"],
  ["women", 1995, "Semifinalist", "Tracy Noonan (née Ducar)", "UNC"],
  ["women", 1995, "Semifinalist", "Erin Poole", "SMU"],
  ["women", 1995, "1st Seed", "Tracy Noonan (née Ducar)", "UNC"],
  ["women", 1995, "2nd Seed", "Erin Poole", "SMU"],
  ["women", 1995, "3rd Seed", "Erin Fahey", "Portland"],
  ["women", 1995, "4th Seed", "Jen Renola", "Notre Dame"],
  ["women", 1996, "National Champion", "Siri Mullinix", "UNC"],
  ["women", 1996, "Runner-Up", "Jen Renola", "Notre Dame"],
  ["women", 1996, "Semifinalist", "Cheryl Loveless", "Portland"],
  ["women", 1996, "Semifinalist", "Christina Sanchez", "Santa Clara"],
  ["women", 1996, "1st Seed", "Siri Mullinix", "UNC"],
  ["women", 1996, "2nd Seed", "Jen Renola", "Notre Dame"],
  ["women", 1996, "3rd Seed", "Cheryl Loveless", "Portland"],
  ["women", 1996, "4th Seed", "Jen Traw", "UConn"],
  ["women", 1997, "National Champion", "Siri Mullinix", "UNC"],
  ["women", 1997, "Runner-Up", "Heather Stone", "UConn"],
  ["women", 1997, "Runner-Up", "Jen Traw", "UConn"],
  ["women", 1997, "Semifinalist", "LaKeysia Beene", "Notre Dame"],
  ["women", 1997, "Semifinalist", "Crystal Gordon", "Santa Clara"],
  ["women", 1997, "1st Seed", "Siri Mullinix", "UNC"],
  ["women", 1997, "2nd Seed", "LaKeysia Beene", "Notre Dame"],
  ["women", 1997, "3rd Seed", "Heather Stone", "UConn"],
  ["women", 1997, "3rd Seed", "Jen Traw", "UConn"],
  ["women", 1997, "4th Seed", "Crystal Gordon", "Santa Clara"],
  ["women", 1998, "National Champion", "Meredith Flaherty (née McCullen)", "Florida"],
  ["women", 1998, "Runner-Up", "Siri Mullinix", "UNC"],
  ["women", 1998, "Semifinalist", "Angela Harrison", "Portland"],
  ["women", 1998, "Semifinalist", "Cheryl Loveless", "Portland"],
  ["women", 1998, "Semifinalist", "Crystal Gordon", "Santa Clara"],
  ["women", 1998, "1st Seed", "Siri Mullinix", "UNC"],
  ["women", 1998, "2nd Seed", "Meredith Flaherty (née McCullen)", "Florida"],
  ["women", 1998, "3rd Seed", "Crystal Gordon", "Santa Clara"],
  ["women", 1998, "4th Seed", "LaKeysia Beene", "Notre Dame"],
  ["women", 1999, "National Champion", "Jenni Branam", "UNC"],
  ["women", 1999, "National Champion", "Kristin DePlatchett", "UNC"],
  ["women", 1999, "Runner-Up", "LaKeysia Beene", "Notre Dame"],
  ["women", 1999, "Semifinalist", "Emily Oleksiuk", "Penn State"],
  ["women", 1999, "Semifinalist", "Crystal Gordon", "Santa Clara"],
  ["women", 1999, "1st Seed", "Crystal Gordon", "Santa Clara"],
  ["women", 1999, "2nd Seed", "Jenni Branam", "UNC"],
  ["women", 1999, "2nd Seed", "Kristin DePlatchett", "UNC"],
  ["women", 1999, "3rd Seed", "Jordan Kellgren", "Florida"],
  ["women", 1999, "3rd Seed", "Regan Wiesemann", "Florida"],
  ["women", 1999, "4th Seed", "Karina LeBlanc", "Nebraska"],
  ["women", 2000, "National Champion", "Jenni Branam", "UNC"],
  ["women", 2000, "Runner-Up", "CiCi Peterson", "UCLA"],
  ["women", 2000, "Semifinalist", "Elizabeth Wagner", "Notre Dame"],
  ["women", 2000, "Semifinalist", "Cheryl Loveless", "Portland"],
  ["women", 2000, "1st Seed", "Elizabeth Wagner", "Notre Dame"],
  ["women", 2000, "2nd Seed", "Hope Solo", "Washington"],
  ["women", 2000, "3rd Seed", "Katie Carson", "Clemson"],
  ["women", 2000, "4th Seed", "Karina LeBlanc", "Nebraska"],
  ["women", 2001, "National Champion", "Alyssa Sobolik", "Santa Clara"],
  ["women", 2001, "Runner-Up", "Jenni Branam", "UNC"],
  ["women", 2001, "Runner-Up", "Kristin DePlatchett", "UNC"],
  ["women", 2001, "Semifinalist", "Jordan Kellgren", "Florida"],
  ["women", 2001, "Semifinalist", "Cristin Shea", "Portland"],
  ["women", 2001, "Semifinalist", "Lauren Arase", "Portland"],
  ["women", 2001, "1st Seed", "Jenni Branam", "UNC"],
  ["women", 2001, "1st Seed", "Kristin DePlatchett", "UNC"],
  ["women", 2001, "2nd Seed", "Alyssa Sobolik", "Santa Clara"],
  ["women", 2001, "3rd Seed", "CiCi Peterson", "UCLA"],
  ["women", 2001, "4th Seed", "Cristin Shea", "Portland"],
  ["women", 2001, "4th Seed", "Lauren Arase", "Portland"],
  ["women", 2002, "National Champion", "Lauren Arase", "Portland"],
  ["women", 2002, "Runner-Up", "Erin Pearson", "Santa Clara"],
  ["women", 2002, "Semifinalist", "Aly Winget", "UNC"],
  ["women", 2002, "Semifinalist", "Amanda Brown", "Penn State"],
  ["women", 2002, "1st Seed", "Nicole Barnhart", "Stanford"],
  ["women", 2002, "2nd Seed", "Aly Winget", "UNC"],
  ["women", 2002, "3rd Seed", "Anna Picarelli", "Pepperdine"],
  ["women", 2002, "4th Seed", "Maria Yatrakis", "UConn"],
  ["women", 2003, "National Champion", "Aly Winget", "UNC"],
  ["women", 2003, "Runner-Up", "Erin Rice", "UConn"],
  ["women", 2003, "Semifinalist", "Joy McKenzie", "Florida State"],
  ["women", 2003, "Semifinalist", "Arianna Criscione", "UCLA"],
  ["women", 2003, "1st Seed", "Aly Winget", "UNC"],
  ["women", 2003, "2nd Seed", "Erika Bohn", "Notre Dame"],
  ["women", 2003, "3rd Seed", "Brittni Goodwin", "Florida"],
  ["women", 2003, "4th Seed", "Arianna Criscione", "UCLA"],
  ["women", 2004, "National Champion", "Erika Bohn", "Notre Dame"],
  ["women", 2004, "Runner-Up", "Valerie Henderson", "UCLA"],
  ["women", 2004, "Semifinalist", "Madeline Jackson", "Princeton"],
  ["women", 2004, "Semifinalist", "Emily Vogelzang", "Princeton"],
  ["women", 2004, "Semifinalist", "Julie Ryder", "Santa Clara"],
  ["women", 2004, "1st Seed", "Aly Winget", "UNC"],
  ["women", 2004, "2nd Seed", "Erin McLeod", "Penn State"],
  ["women", 2004, "3rd Seed", "Christina de Vries", "Virginia"],
  ["women", 2004, "4th Seed", "Erika Bohn", "Notre Dame"],
  ["women", 2005, "National Champion", "Cori Alexander", "Portland"],
  ["women", 2005, "Runner-Up", "Valerie Henderson", "UCLA"],
  ["women", 2005, "Semifinalist", "Ali Mims", "Florida State"],
  ["women", 2005, "Semifinalist", "Erin McLeod", "Penn State"],
  ["women", 2005, "1st Seed", "Erin McLeod", "Penn State"],
  ["women", 2005, "2nd Seed", "Valerie Henderson", "UCLA"],
  ["women", 2005, "3rd Seed", "Aly Winget", "UNC"],
  ["women", 2005, "4th Seed", "Cori Alexander", "Portland"],
  ["women", 2006, "National Champion", "Anna Rodenbough", "UNC"],
  ["women", 2006, "Runner-Up", "Lauren Karas", "Notre Dame"],
  ["women", 2006, "Semifinalist", "Ali Mims", "Florida State"],
  ["women", 2006, "Semifinalist", "Valerie Henderson", "UCLA"],
  ["women", 2006, "1st Seed", "Anna Rodenbough", "UNC"],
  ["women", 2006, "2nd Seed", "Meagan McCray", "Santa Clara"],
  ["women", 2006, "3rd Seed", "Lauren Karas", "Notre Dame"],
  ["women", 2006, "4th Seed", "Dianna Pfenninger", "Texas"],
  ["women", 2007, "National Champion", "Kristin Olsen", "USC"],
  ["women", 2007, "Runner-Up", "Erin McNulty", "Florida State"],
  ["women", 2007, "Semifinalist", "Lauren Karas", "Notre Dame"],
  ["women", 2007, "Semifinalist", "Valerie Henderson", "UCLA"],
  ["women", 2007, "1st Seed", "Ashlyn Harris", "UNC"],
  ["women", 2007, "2nd Seed", "Alyssa Naeher", "Penn State"],
  ["women", 2007, "3rd Seed", "Valerie Henderson", "UCLA"],
  ["women", 2007, "4th Seed", "Erica Holland", "Stanford"],
  ["women", 2008, "National Champion", "Anna Rodenbough", "UNC"],
  ["women", 2008, "Runner-Up", "Kelsey Lysander", "Notre Dame"],
  ["women", 2008, "Semifinalist", "Kira Maker", "Stanford"],
  ["women", 2008, "Semifinalist", "Ashley Thompson", "UCLA"],
  ["women", 2008, "1st Seed", "Kelsey Lysander", "Notre Dame"],
  ["women", 2008, "2nd Seed", "Ashley Thompson", "UCLA"],
  ["women", 2008, "3rd Seed", "Anna Rodenbough", "UNC"],
  ["women", 2008, "4th Seed", "Kira Maker", "Stanford"],
  ["women", 2009, "National Champion", "Ashlyn Harris", "UNC"],
  ["women", 2009, "Runner-Up", "Kira Maker", "Stanford"],
  ["women", 2009, "Semifinalist", "Nikki Weiss", "Notre Dame"],
  ["women", 2009, "Semifinalist", "Chante' Sandiford", "UCLA"],
  ["women", 2009, "1st Seed", "Kira Maker", "Stanford"],
  ["women", 2009, "2nd Seed", "Ashlyn Harris", "UNC"],
  ["women", 2009, "3rd Seed", "Erin McNulty", "Florida State"],
  ["women", 2009, "4th Seed", "Chante' Sandiford", "UCLA"],
  ["women", 2010, "National Champion", "Nikki Weiss", "Notre Dame"],
  ["women", 2010, "Runner-Up", "Emily Oliver", "Stanford"],
  ["women", 2010, "Semifinalist", "Jillian Mastroianni", "Boston College"],
  ["women", 2010, "Semifinalist", "Katie Greenberg", "Ohio State"],
  ["women", 2010, "1st Seed", "Emily Oliver", "Stanford"],
  ["women", 2010, "2nd Seed", "Yewande Balogun", "Maryland"],
  ["women", 2010, "3rd Seed", "Hannah Daly", "UNC"],
  ["women", 2010, "4th Seed", "Hailee DeYoung", "Portland"],
  ["women", 2010, "4th Seed", "Erin Dees", "Portland"],
  ["women", 2011, "National Champion", "Emily Oliver", "Stanford"],
  ["women", 2011, "Runner-Up", "Tara Campbell", "Duke"],
  ["women", 2011, "Semifinalist", "Kelsey Wys", "Florida State"],
  ["women", 2011, "Semifinalist", "Aubrey Kingsbury (née Bledsoe)", "Wake Forest"],
  ["women", 2011, "1st Seed", "Emily Oliver", "Stanford"],
  ["women", 2011, "2nd Seed", "Aubrey Kingsbury (née Bledsoe)", "Wake Forest"],
  ["women", 2011, "3rd Seed", "Tara Campbell", "Duke"],
  ["women", 2011, "4th Seed", "Kelsey Wys", "Florida State"],
  ["women", 2012, "National Champion", "Adelaide Gay", "UNC"],
  ["women", 2012, "Runner-Up", "Erin McNulty", "Penn State"],
  ["women", 2012, "Semifinalist", "Kelsey Wys", "Florida State"],
  ["women", 2012, "Semifinalist", "Emily Oliver", "Stanford"],
  ["women", 2012, "1st Seed", "Emily Oliver", "Stanford"],
  ["women", 2012, "2nd Seed", "Erin McNulty", "Penn State"],
  ["women", 2012, "3rd Seed", "Kelsey Wys", "Florida State"],
  ["women", 2012, "4th Seed", "Erica Owens", "BYU"],
  ["women", 2013, "National Champion", "Katelyn Rowland", "UCLA"],
  ["women", 2013, "Runner-Up", "Kelsey Wys", "Florida State"],
  ["women", 2013, "Semifinalist", "Morgan Stearns", "Virginia"],
  ["women", 2013, "Semifinalist", "Dayle Colpitts", "Virginia Tech"],
  ["women", 2013, "1st Seed", "Morgan Stearns", "Virginia"],
  ["women", 2013, "2nd Seed", "Dayle Colpitts", "Virginia Tech"],
  ["women", 2013, "3rd Seed", "Kelsey Wys", "Florida State"],
  ["women", 2013, "4th Seed", "Anna Sieloff", "UNC"],
  ["women", 2014, "National Champion", "Cassie Miller", "Florida State"],
  ["women", 2014, "Runner-Up", "Morgan Stearns", "Virginia"],
  ["women", 2014, "Semifinalist", "Jane Campbell", "Stanford"],
  ["women", 2014, "Semifinalist", "Jordan Day", "Texas A&M"],
  ["women", 2014, "1st Seed", "Katelyn Rowland", "UCLA"],
  ["women", 2014, "2nd Seed", "Cassie Miller", "Florida State"],
  ["women", 2014, "3rd Seed", "Jane Campbell", "Stanford"],
  ["women", 2014, "4th Seed", "Jordan Day", "Texas A&M"],
  ["women", 2015, "National Champion", "Britt Eckerstrom", "Penn State"],
  ["women", 2015, "Runner-Up", "EJ Proctor", "Duke"],
  ["women", 2015, "Semifinalist", "Cassie Miller", "Florida State"],
  ["women", 2015, "Semifinalist", "Casey Murphy", "Rutgers"],
  ["women", 2015, "1st Seed", "Cassie Miller", "Florida State"],
  ["women", 2015, "2nd Seed", "Britt Eckerstrom", "Penn State"],
  ["women", 2015, "3rd Seed", "Morgan Stearns", "Virginia"],
  ["women", 2015, "4th Seed", "Jane Campbell", "Stanford"],
  ["women", 2016, "National Champion", "Sammy Jo Prudhomme", "USC"],
  ["women", 2016, "Runner-Up", "Rylee Foster", "West Virginia"],
  ["women", 2016, "Runner-Up", "Michelle Newhouse", "West Virginia"],
  ["women", 2016, "Semifinalist", "Arielle Schechtman", "Georgetown"],
  ["women", 2016, "Semifinalist", "Lindsey Harris", "UNC"],
  ["women", 2016, "1st Seed", "Jane Campbell", "Stanford"],
  ["women", 2016, "2nd Seed", "Mikayla Krzeczowski", "South Carolina"],
  ["women", 2016, "3rd Seed", "Rylee Foster", "West Virginia"],
  ["women", 2016, "3rd Seed", "Michelle Newhouse", "West Virginia"],
  ["women", 2016, "4th Seed", "Kaylan Marckese", "Florida"],
  ["women", 2017, "National Champion", "Alison Jahansouz", "Stanford"],
  ["women", 2017, "Runner-Up", "Teagan Micah", "UCLA"],
  ["women", 2017, "Semifinalist", "Mikayla Krzeczowski", "South Carolina"],
  ["women", 2017, "Semifinalist", "EJ Proctor", "Duke"],
  ["women", 2017, "1st Seed", "Alison Jahansouz", "Stanford"],
  ["women", 2017, "2nd Seed", "Samantha Leshnak", "UNC"],
  ["women", 2017, "3rd Seed", "Mikayla Krzeczowski", "South Carolina"],
  ["women", 2017, "4th Seed", "EJ Proctor", "Duke"],
  ["women", 2018, "National Champion", "Brooke Bollinger", "Florida State"],
  ["women", 2018, "National Champion", "Caroline Jeffers", "Florida State"],
  ["women", 2018, "Runner-Up", "Samantha Leshnak", "UNC"],
  ["women", 2018, "Semifinalist", "Alison Jahansouz", "Stanford"],
  ["women", 2018, "Semifinalist", "Arielle Schechtman", "Georgetown"],
  ["women", 2018, "1st Seed", "Alison Jahansouz", "Stanford"],
  ["women", 2018, "2nd Seed", "Brooke Bollinger", "Florida State"],
  ["women", 2018, "2nd Seed", "Caroline Jeffers", "Florida State"],
  ["women", 2018, "3rd Seed", "Samantha Leshnak", "UNC"],
  ["women", 2018, "4th Seed", "Arielle Schechtman", "Georgetown"],
  ["women", 2019, "National Champion", "Katie Meyer", "Stanford"],
  ["women", 2019, "Runner-Up", "Claudia Dickey", "UNC"],
  ["women", 2019, "Semifinalist", "Teagan Micah", "UCLA"],
  ["women", 2019, "Semifinalist", "Ella Dederick", "Washington State"],
  ["women", 2019, "1st Seed", "Katie Meyer", "Stanford"],
  ["women", 2019, "2nd Seed", "Claudia Dickey", "UNC"],
  ["women", 2019, "3rd Seed", "Laurel Ivory", "Virginia"],
  ["women", 2019, "4th Seed", "Caroline Jeffers", "Florida State"],
  ["women", 2020, "National Champion", "Marlee Nicolos", "Santa Clara"],
  ["women", 2020, "Runner-Up", "Cristina Roque", "Florida State"],
  ["women", 2020, "Semifinalist", "Claudia Dickey", "UNC"],
  ["women", 2020, "Semifinalist", "Laurel Ivory", "Virginia"],
  ["women", 2020, "1st Seed", "Cristina Roque", "Florida State"],
  ["women", 2020, "2nd Seed", "Claudia Dickey", "UNC"],
  ["women", 2020, "3rd Seed", "Lauren Brzykcy", "UCLA"],
  ["women", 2020, "4th Seed", "Emily Alvarado", "TCU"],
  ["women", 2021, "National Champion", "Cristina Roque", "Florida State"],
  ["women", 2021, "Runner-Up", "Cassidy Smith", "BYU"],
  ["women", 2021, "Semifinalist", "Kylie Foutch", "Santa Clara"],
  ["women", 2021, "Semifinalist", "Meagan McClelland", "Rutgers"],
  ["women", 2021, "1st Seed", "Cristina Roque", "Florida State"],
  ["women", 2021, "2nd Seed", "Laurel Ivory", "Virginia"],
  ["women", 2021, "3rd Seed", "Ruthie Jones", "Duke"],
  ["women", 2021, "4th Seed", "Meagan McClelland", "Rutgers"],
  ["women", 2022, "National Champion", "Lauren Brzykcy", "UCLA"],
  ["women", 2022, "Runner-Up", "Emmie Allen", "UNC"],
  ["women", 2022, "Semifinalist", "Cristina Roque", "Florida State"],
  ["women", 2022, "Semifinalist", "McKinley Crone", "Alabama"],
  ["women", 2022, "1st Seed", "Cristina Roque", "Florida State"],
  ["women", 2022, "2nd Seed", "Lauren Brzykcy", "UCLA"],
  ["women", 2022, "3rd Seed", "McKinley Crone", "Alabama"],
  ["women", 2022, "4th Seed", "Mackenzie Wood", "Notre Dame"],
  ["women", 2023, "National Champion", "Cristina Roque", "Florida State"],
  ["women", 2023, "Runner-Up", "Ryan Campbell", "Stanford"],
  ["women", 2023, "Semifinalist", "Halle Mackiewicz", "Clemson"],
  ["women", 2023, "Semifinalist", "Lynette Bryant", "BYU"],
  ["women", 2023, "1st Seed", "Cristina Roque", "Florida State"],
  ["women", 2023, "2nd Seed", "Neeku Purcell", "UCLA"],
  ["women", 2023, "3rd Seed", "Lynette Bryant", "BYU"],
  ["women", 2023, "4th Seed", "Halle Mackiewicz", "Clemson"],
  ["women", 2024, "National Champion", "Clare Gagne", "UNC"],
  ["women", 2024, "Runner-Up", "Valentina Amaral", "Wake Forest"],
  ["women", 2024, "Semifinalist", "Leah Freeman", "Duke"],
  ["women", 2024, "Semifinalist", "Haley Craig", "Stanford"],
  ["women", 2024, "1st Seed", "Leah Freeman", "Duke"],
  ["women", 2024, "2nd Seed", "Maddy Anderson", "Mississippi State"],
  ["women", 2024, "3rd Seed", "Addie Todd", "Florida State"],
  ["women", 2024, "4th Seed", "Laurence Gladu", "USC"],
  ["women", 2025, "National Champion", "Kate Ockene", "Florida State"],
  ["women", 2025, "Runner-Up", "Caroline Birkel", "Stanford"],
  ["women", 2025, "Semifinalist", "Caroline Dysart", "Duke"],
  ["women", 2025, "Semifinalist", "Liv Geller", "TCU"],
  ["women", 2025, "1st Seed", "Sonoma Kasica", "Notre Dame"],
  ["women", 2025, "2nd Seed", "Victoria Safradin", "Virginia"],
  ["women", 2025, "3rd Seed", "Caroline Birkel", "Stanford"],
  ["women", 2025, "4th Seed", "Sara Wojdelko", "Vanderbilt"],
  ["women", 2026, "National Champion", "Molly Vapensky", "Duke"],
  ["women", 2026, "Runner-Up", "Alexa Gianoplus", "Vanderbilt"],
  ["women", 2026, "Semifinalist", "Valentina Amaral", "Wake Forest"],
  ["women", 2026, "Semifinalist", "Sonoma Kasica", "Notre Dame"],
  ["women", 2026, "1st Seed", "Peyton Trayer", "UNC"],
  ["women", 2026, "2nd Seed", "Noe Henning", "Michigan State"],
  ["women", 2026, "3rd Seed", "Alexa Gianoplus", "Vanderbilt"],
  ["women", 2026, "4th Seed", "Peighton Northrup", "Ohio State"],
];

export const ROOM1_COLLEGE_RECORDS: readonly Room1CollegeRecord[] = ROWS.map(([gender, year, role, keeper, school]) => ({
  gender,
  year,
  role,
  keeper,
  school,
}));

export interface Room1HeldBack {
  gender: Room1Gender;
  year: number;
  role: Room1Role;
  keeper: string;
  school: string;
  reason: string;
}

/** Source rows held back because the local source marks the school as not Division I. */
export const ROOM1_D1_HELD_BACK: readonly Room1HeldBack[] = [
  { gender: "women", year: 1982, role: "Semifinalist", keeper: "Ruth Harker", school: "Missouri-St. Louis", reason: "Missouri-St. Louis women: \"never Division I\" (gap-board note)" },
  { gender: "women", year: 1982, role: "3rd Seed", keeper: "Ruth Harker", school: "Missouri-St. Louis", reason: "Missouri-St. Louis women: \"never Division I\" (gap-board note)" },
  { gender: "women", year: 1985, role: "3rd Seed", keeper: "Raquel Zuniga", school: "Cal State-Hayward", reason: "Cal State-Hayward: on GAP_OFF_BOARD (not D1)" },
];

export const ROOM1_D1_COVERAGE = {
  menFrom: 1974,
  menTo: 2025,
  womenFrom: 1982,
  womenTo: 2026,
  note:
    "Only existing local D1 records on hand are loaded so far: men's NCAA Division I tournament goalkeepers 1974–2025 " +
    "(Everybody Soccer History of College Goalkeepers dataset) and women's NCAA Division I College Cup goalkeepers 1982–2026 " +
    "(Women's College Goalkeepers book data). Men's 2026 and earlier pre-division seasons are not loaded. " +
    "Records list the goalkeeper, school, season and tournament role exactly as recorded; match scores are not part of these sources.",
  heldBackNote:
    "Held back as not Division I per the local source: women's 1980–81 AIAW national titles, and women's entries for " +
    "Missouri-St. Louis (never Division I) and Cal State-Hayward (off the D1 gap board). " +
    "Men's 1959–1973 NCAA tournament seasons predate the division split and are not loaded.",
} as const;

export function room1EraOf(year: number): string {
  const d = Math.floor(year / 10) * 10;
  return d + "s";
}

// ---------------------------------------------------------------------------
// U.S. Open Cup bracket shell
// ---------------------------------------------------------------------------
export const ROOM1_USOC_FORTHCOMING = "Data forthcoming — bracket shell ready for import";
export const ROOM1_USOC_MODAL_NOTE = "Bracket structure ready — USOC match data awaiting import";

export interface Room1UsocMatch {
  id: string;
  round: string;
  slot: number;
  /** null until verified local data is imported. */
  home: string | null;
  away: string | null;
  score: string | null;
  winner: string | null;
  date: string | null;
  homeKeeper: string | null;
  awayKeeper: string | null;
}

export interface Room1UsocRound {
  id: string;
  label: string;
  matches: number;
}

/** Generic single-elimination rounds for the shell (structure only, no results). */
export const ROOM1_USOC_ROUNDS: readonly Room1UsocRound[] = [
  { id: "r32", label: "Round of 32", matches: 16 },
  { id: "r16", label: "Round of 16", matches: 8 },
  { id: "qf", label: "Quarterfinals", matches: 4 },
  { id: "sf", label: "Semifinals", matches: 2 },
  { id: "f", label: "Final", matches: 1 },
];

/** Imported USOC editions, keyed by season. Empty until verified local data is imported. */
export const ROOM1_USOC_EDITIONS: Readonly<Record<string, readonly Room1UsocMatch[]>> = {};

export function room1UsocBracket(season: string | null): {
  rounds: { round: Room1UsocRound; matches: Room1UsocMatch[] }[];
  populated: boolean;
} {
  const imported = season ? ROOM1_USOC_EDITIONS[season] : undefined;
  const rounds = ROOM1_USOC_ROUNDS.map((round) => {
    const matches: Room1UsocMatch[] = [];
    for (let i = 0; i < round.matches; i++) {
      const found = imported?.find((m) => m.round === round.id && m.slot === i);
      matches.push(
        found ?? {
          id: (season ?? "shell") + "-" + round.id + "-" + i,
          round: round.id,
          slot: i,
          home: null,
          away: null,
          score: null,
          winner: null,
          date: null,
          homeKeeper: null,
          awayKeeper: null,
        },
      );
    }
    return { round, matches };
  });
  return { rounds, populated: !!imported && imported.length > 0 };
}

// ---------------------------------------------------------------------------
// Room geometry (Archive local u/v; verified against ARCHIVE_SIDE_ROOMS in americanArchiveData.ts)
// ---------------------------------------------------------------------------
export interface Room1Rect { u0: number; u1: number; v0: number; v1: number }

export const ROOM1_BOUNDS = {
  uMin: 43.87,
  uMax: 58.51,
  vMin: -12.46,
  vMax: -2.25,
  doorCenterV: -7.36,
  doorWidth: 2.6,
  doorVMin: -8.66,
  doorVMax: -6.06,
  ceilingY: 4.64,
  baseboardTopY: 0.18,
  baseboardProudM: 0.022,
  crownBottomY: 4.492,
  dividerOuterU: 43.65,
  /** Visible finished interior wall faces for exact flush mounting. */
  faces: {
    eastU: 58.50, // ivory lining face, 1 cm proud of the outer wall inner face
    southV: -12.46, // partition to Room 2, north face
    northV: -2.26, // ivory lining face of the Archive north wall
    westU: 43.87, // divider wall room-side face
  },
} as const;

/** Approved concept swatches (rooms-concepts/common.py, Room 1). */
export const ROOM1_PALETTE = {
  sandstone: "#e3d6be",
  slateNavy: "#263445",
  slateNavyDeep: "#1e2833",
  panelNavy: "#1b2531",
  haloNavy: "#31404f",
  mutedBrass: "#a98a52",
  brassLight: "#b5975c",
  bleachedOak: "#e9dcc2",
  limestone: "#d8d0c1",
  limestoneJoint: "#c6bca9",
  linen: "#efe4cc",
  linenAlt: "#e2d2b0",
  ivoryText: "#f1e5c9",
  walnut: "#5e412c",
  walnutDark: "#3e2a1c",
  walnutTop: "#6e4d34",
  glass: "#c9d6da",
} as const;

export const ROOM1_SKIN_PROUD = 0.002;

type SkinWall = "east" | "south" | "north" | "west-north" | "west-south" | "jamb-north" | "jamb-south";

/** Slate-navy wall skins, 2 mm proud of each finished interior face. West skins cover the entry piers only. */
export const ROOM1_WALL_SKINS: readonly { id: string; wall: SkinWall; rect: Room1Rect; y0: number; y1: number }[] = (() => {
  const F = ROOM1_BOUNDS.faces, P = ROOM1_SKIN_PROUD, B = ROOM1_BOUNDS;
  const y1 = B.ceilingY;
  return [
    { id: "r1-skin-east", wall: "east" as const, rect: { u0: F.eastU - P, u1: F.eastU, v0: F.southV, v1: F.northV }, y0: 0, y1 },
    { id: "r1-skin-south", wall: "south" as const, rect: { u0: F.westU, u1: F.eastU, v0: F.southV, v1: F.southV + P }, y0: 0, y1 },
    { id: "r1-skin-north", wall: "north" as const, rect: { u0: F.westU, u1: F.eastU, v0: F.northV - P, v1: F.northV }, y0: 0, y1 },
    { id: "r1-skin-west-south", wall: "west-south" as const, rect: { u0: F.westU, u1: F.westU + P, v0: F.southV, v1: B.doorVMin }, y0: 0, y1 },
    { id: "r1-skin-west-north", wall: "west-north" as const, rect: { u0: F.westU, u1: F.westU + P, v0: B.doorVMax, v1: F.northV }, y0: 0, y1 },
    // Jamb reveals inside the opening only (u 43.65..43.87); the corridor face (u 43.65) stays ivory.
    { id: "r1-skin-jamb-south", wall: "jamb-south" as const, rect: { u0: B.dividerOuterU, u1: F.westU, v0: B.doorVMin, v1: B.doorVMin + P }, y0: 0, y1 },
    { id: "r1-skin-jamb-north", wall: "jamb-north" as const, rect: { u0: B.dividerOuterU, u1: F.westU, v0: B.doorVMax - P, v1: B.doorVMax }, y0: 0, y1 },
  ];
})();

/** Warm sandstone ceiling skin, 3 mm below the 4.64 m ceiling, inset behind the crown bands. */
export const ROOM1_CEILING_SKIN = { rect: { u0: 43.872, u1: 58.498, v0: -12.458, v1: -2.262 } as Room1Rect, y: 4.637 };

/** Polished limestone floor inset strictly inside the finished Room 1 faces. Archive floor is y 0.001. */
export const ROOM1_FLOOR = {
  limestone: { rect: { u0: 43.872, u1: 58.498, v0: -12.458, v1: -2.262 } as Room1Rect, y: 0.003 },
  jointY: 0.005,
  jointW: 0.012,
  tileU: 1.21883,
  tileV: 1.2745,
  brassY: 0.007,
  brassW: 0.035,
} as const;

export interface Room1Seg { id: string; u0: number; v0: number; u1: number; v1: number }

/**
 * Brass bracket-grid floor inlay, from the approved plan: a spine from the doorway to the back wall,
 * three bracket branches stepping outward on both sides, and a cross bar near the back.
 * Plan coordinates: x = depth from the back wall (uMax - u).
 */
export function room1BracketInlay(): Room1Seg[] {
  const vc = ROOM1_BOUNDS.doorCenterV;
  const U = (x: number) => ROOM1_BOUNDS.uMax - x;
  const segs: Room1Seg[] = [];
  segs.push({ id: "spine", u0: U(13.39), v0: vc, u1: U(1.25), v1: vc });
  const branches: [number, number][] = [[12.2, 10.2], [9.2, 7.2], [6.2, 4.2]];
  branches.forEach(([xa, xb], k) => {
    const off = 1.25 + k * 0.55;
    for (const s of [-1, 1]) {
      const v = vc + s * off;
      segs.push({ id: "branch-" + k + "-" + s + "-rise", u0: U(xa), v0: vc, u1: U(xa), v1: v });
      segs.push({ id: "branch-" + k + "-" + s + "-run", u0: U(xa), v0: v, u1: U(xb), v1: v });
    }
  });
  segs.push({ id: "cross", u0: U(2.6), v0: vc - 2.35, u1: U(2.6), v1: vc + 2.35 });
  return segs;
}

export function room1FloorJoints(): Room1Seg[] {
  const R = ROOM1_FLOOR.limestone.rect;
  const segs: Room1Seg[] = [];
  for (let i = 1; ; i++) {
    const u = R.u0 + i * ROOM1_FLOOR.tileU;
    if (u >= R.u1 - 0.05) break;
    segs.push({ id: "joint-u-" + i, u0: u, v0: R.v0, u1: u, v1: R.v1 });
  }
  for (let j = 1; ; j++) {
    const v = R.v0 + j * ROOM1_FLOOR.tileV;
    if (v >= R.v1 - 0.05) break;
    segs.push({ id: "joint-v-" + j, u0: R.u0, v0: v, u1: R.u1, v1: v });
  }
  return segs;
}

export interface Room1Pennant {
  id: string;
  v: number;
  halfW: number;
  alt: boolean;
  group: "usoc" | "ncaa";
  /** Index into ROOM1_USOC_PENNANTS / ROOM1_NCAA_PENNANTS (0 = most titles). */
  rank: number;
}
export interface Room1PennantRail {
  id: string;
  u: number;
  v0: number;
  v1: number;
  railBottomY: number;
  railTopY: number;
  pennants: Room1Pennant[];
}

export const ROOM1_PENNANT = {
  topY: 4.12,
  shoulderY: 3.42,
  tipY: 3.02,
  minClearanceY: 2.9,
  thicknessU: 0.012,
} as const;

/**
 * Five bleached-oak rails perpendicular to entry (running north–south), each with six felt crest pennants
 * (mockup): three U.S. Open Cup club pennants on the north half (the U.S. Open Cup bracket wall side) and
 * three NCAA program pennants on the south half (the College Cup wall side). Rank 1 of each group hangs on
 * the rail nearest the entry, beside the central aisle.
 */
export const ROOM1_PENNANT_RAILS: readonly Room1PennantRail[] = (() => {
  const xs = [2.4, 4.85, 7.3, 9.75, 12.2]; // plan depth from the back wall
  return xs.map((x, ri) => {
    const u = ROOM1_BOUNDS.uMax - x;
    const v0 = -11.76, v1 = -2.96;
    const n = 6;
    const fromEntry = xs.length - 1 - ri; // 0 = rail nearest the west entry
    const pennants: Room1Pennant[] = [];
    for (let k = 0; k < n; k++) {
      // k = 0..2 south half (NCAA), k = 3..5 north half (USOC); slot 0 is beside the central aisle.
      const ncaa = k < 3;
      const slot = ncaa ? 2 - k : k - 3;
      pennants.push({
        id: "r1-pennant-" + (ri + 1) + "-" + (k + 1),
        v: v0 + (v1 - v0) * ((k + 0.5) / n),
        halfW: 0.56,
        alt: (k + ri) % 2 === 1,
        group: ncaa ? "ncaa" : "usoc",
        rank: fromEntry * 3 + slot,
      });
    }
    return { id: "r1-pennant-rail-" + (ri + 1), u, v0, v1, railBottomY: 4.12, railTopY: 4.24, pennants };
  });
})();

export type Room1Wall = "east" | "south" | "north" | "west";
export interface Room1WallFixture {
  id: string;
  wall: Room1Wall;
  centerU: number;
  centerV: number;
  centerY: number;
  widthM: number;
  heightM: number;
  depthM: number;
  /** Finished wall face the skin sits on. */
  wallFaceCoord: number;
  nu: number;
  nv: number;
  exhibit: "college" | "usoc" | "overview" | "league";
}

const SK = ROOM1_SKIN_PROUD;
const FF = ROOM1_BOUNDS.faces;

/** East (back) focal wall: header band, two crest shields and the interactive overview panel. */
export const ROOM1_EAST_HEADER: Room1WallFixture = {
  id: "r1-east-header", wall: "east", centerU: FF.eastU - SK, centerV: -7.36, centerY: 3.62, widthM: 7.6, heightM: 0.62, depthM: 0.03,
  wallFaceCoord: FF.eastU, nu: -1, nv: 0, exhibit: "overview",
};
export const ROOM1_EAST_CRESTS: readonly Room1WallFixture[] = [
  { id: "r1-east-crest-college", wall: "east", centerU: FF.eastU - SK, centerV: -9.36, centerY: 2.2, widthM: 1.5, heightM: 1.8, depthM: 0.03,
    wallFaceCoord: FF.eastU, nu: -1, nv: 0, exhibit: "college" },
  { id: "r1-east-crest-usoc", wall: "east", centerU: FF.eastU - SK, centerV: -5.36, centerY: 2.2, widthM: 1.5, heightM: 1.8, depthM: 0.03,
    wallFaceCoord: FF.eastU, nu: -1, nv: 0, exhibit: "usoc" },
];
export const ROOM1_EAST_OVERVIEW: Room1WallFixture = {
  id: "r1-east-overview", wall: "east", centerU: FF.eastU - SK, centerV: -7.36, centerY: 2.05, widthM: 2.1, heightM: 2.1, depthM: 0.03,
  wallFaceCoord: FF.eastU, nu: -1, nv: 0, exhibit: "overview",
};

/** North wall: U.S. Open Cup bracket wall. */
/** North wall: Open & Amateur Cup champions board. GKH-354: lowered and scaled to the same 7.4 : 3.4
 *  proportion so its top (3.04 m) sits below the 3.02 m pennant tips' sightline from the room floor,
 *  and the hanging crest pennants no longer clip the board's title and top frame. */
export const ROOM1_NORTH_BRACKET: Room1WallFixture = {
  id: "r1-north-usoc-bracket", wall: "north", centerU: 51.19, centerV: FF.northV - SK, centerY: 1.77, widthM: 5.53, heightM: 2.54, depthM: 0.035,
  wallFaceCoord: FF.northV, nu: 0, nv: -1, exhibit: "usoc",
};

/** South wall: Men's & Women's D1 College Cup wall. */
export const ROOM1_SOUTH_COLLEGE: Room1WallFixture = {
  id: "r1-south-college-cup", wall: "south", centerU: 51.19, centerV: FF.southV + SK, centerY: 2.2, widthM: 7.4, heightM: 3.4, depthM: 0.035,
  wallFaceCoord: FF.southV, nu: 0, nv: 1, exhibit: "college",
};

/** West entry piers: framing intro plaques, clear of the doorway (v -8.66..-6.06) and baseboards. */
export const ROOM1_ENTRY_PLAQUES: readonly (Room1WallFixture & { kind: "college" | "usoc" })[] = [
  { id: "r1-entry-college", kind: "college", wall: "west", centerU: FF.westU + SK, centerV: -10.56, centerY: 2.05, widthM: 2.3, heightM: 1.4, depthM: 0.03,
    wallFaceCoord: FF.westU, nu: 1, nv: 0, exhibit: "college" },
  { id: "r1-entry-usoc", kind: "usoc", wall: "west", centerU: FF.westU + SK, centerV: -4.16, centerY: 2.05, widthM: 2.3, heightM: 1.4, depthM: 0.03,
    wallFaceCoord: FF.westU, nu: 1, nv: 0, exhibit: "usoc" },
];

/** East (back) focal wall: six Division I league champion-goalkeeper posters (GKH-390, Billy t1239u),
 *  replacing the former "The Big Tournament" header, crest shields and overview panel.
 *  Top row (men): ASL, NASL, MLS. Bottom row (women): WUSA, WPS, NWSL. Tops stay below the pennant sightline. */
export type Room1LeagueKey = "asl" | "nasl" | "mls" | "wusa" | "wps" | "nwsl";
export const ROOM1_EAST_LEAGUE_POSTERS: readonly (Room1WallFixture & { league: Room1LeagueKey })[] = (() => {
  const w = 2.9, h = 1.36;
  // Looking toward the east wall, decreasing v runs from left to right: ASL, NASL, MLS / WUSA, WPS, NWSL.
  const vs = [-4.21, -7.36, -10.51];
  const rows: [number, Room1LeagueKey[]][] = [
    [2.27, ["asl", "nasl", "mls"]],
    [0.81, ["wusa", "wps", "nwsl"]],
  ];
  const out: (Room1WallFixture & { league: Room1LeagueKey })[] = [];
  for (const [y, ids] of rows) ids.forEach((league, i) => out.push({
    id: "r1-east-league-" + league, league, wall: "east", centerU: FF.eastU - SK, centerV: vs[i], centerY: y,
    widthM: w, heightM: h, depthM: 0.03, wallFaceCoord: FF.eastU, nu: -1, nv: 0, exhibit: "league",
  }));
  return out;
})();

export const ROOM1_WALL_FIXTURES: readonly Room1WallFixture[] = [
  ROOM1_EAST_HEADER,
  ...ROOM1_EAST_CRESTS,
  ROOM1_EAST_OVERVIEW,
  ROOM1_NORTH_BRACKET,
  ROOM1_SOUTH_COLLEGE,
  ...ROOM1_ENTRY_PLAQUES,
];

/** Low walnut match-program & trophy-case table at room centre (plan: depth 3.55..6.35 from back, 1.6 m across). */
export const ROOM1_TABLE = {
  id: "r1-program-trophy-table",
  u: 51.19,
  v: -7.36,
  depthU: 2.8,
  widthV: 1.6,
  bodyTopY: 0.72,
  topY: 0.78,
  glassTopY: 0.98,
} as const;
