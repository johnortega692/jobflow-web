import assert from "node:assert/strict";
import test from "node:test";
import { importJobInfoFromProposalText } from "./proposalPdfImport.ts";
const ROGER_PROPOSAL = `
Painting Bid Proposal
Date: November 16, 2026
Proposal To: Alex Smith/Danny Nunez Project: CrowdStrike - Sunnyvale HQ 90% CD
BCCI Construction 220 West Washington Ave.
150 E Dana St. Mt View 94041 Sunnyvale, Ca.  94066
Phone: 650-602-5003 Email: alex.smith@bcciconst.com
We hereby propose to furnish all materials and perform all the labor necessary for the completion of the lath and plaster system depicted
and specified in the bid documents and clarifications described below
Plan Date: 8/21/2026
Base Bid Total $477,600.00
Specific Items Included In Our Bid:  (To Aid In Clarifying Scope of Work)
1. Paint Interior Gyp Walls and Accent Colors per 90% CD Drawings 8-21-2026
2. Paint all Gyp Ceilings, Gyp Soffits and Gyp Wrapped Columns
3. Paint all Exposed Steel Columns at Level 1, Level 5, Level 6, Level 7
4. Paint all Exposed Open Ceiling Structure. Apply protection to K13. Apply Dryfall Ceiling Paint on Off Hours.
5. Apply primer only at all Wall Covering, FWP and Wood Wall locations
6. Paint all HM Doors/HM Frames and Garage Door per DD 2
7. Includes Caulking at Wood Base an all excessive gaps at T-Bar Grid wall angle. Per BCCI Quality Standards
8. Prep Primer and Paint all Wood Base WB01 WB02 WB03 per Finish Plans
9. Paint all Elevator Doors and Frames at Level 1, Level 5, Level 6, Level 7. Price Includes ScuffMaster
10. Paint Steel components at New Connecting Feature Stairs, including Rails, Stringers, and Risers
11. Apply Zinser 123 Primer at all Wall Covering, FWP and Wood Locations
12. High Reach Lift Equipment is included. To be provided by ICBI
13. All pricing listed is good for 60 days maximum from the date of this proposal
Specific Items Which Are Specifically Excluded From Our Bid:
1. Fireproof acoustical sealants of any kind
`;
test("roger reader keeps the job city off the GC address", () => {
    const result = importJobInfoFromProposalText(ROGER_PROPOSAL, "CrowdStrike Sunnyvale HQ 90 CD Paint Bid Proposal r4.pdf");
    assert.equal(result.source, "roger");
    assert.equal(result.patch.job_name, "CrowdStrike - Sunnyvale HQ 90% CD");
    assert.equal(result.patch.job_address, "220 West Washington Ave.");
    assert.equal(result.patch.contractor, "BCCI Construction");
    assert.equal(result.patch.jobInfo.gc_pm, "Alex Smith/Danny Nunez");
    assert.equal(result.patch.jobInfo.gc_address, "150 E Dana St. Mt View 94041");
    assert.equal(result.patch.jobInfo.job_city, "Sunnyvale");
    assert.equal(result.patch.jobInfo.job_county, "CA");
    assert.equal(result.patch.jobInfo.job_zip, "94066");
    assert.equal(result.patch.jobInfo.gc_address?.includes("described below"), false);
    assert.equal(result.patch.jobInfo.gc_address?.includes("Sunnyvale"), false);
    assert.equal(result.patch.jobInfo.scope_of_out_work, "Paint gyp walls, ceilings, columns, exposed steel, doors and frames, and wood base, with primer at wallcovering, FWP, and wood.");
});
