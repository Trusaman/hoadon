import { expect, test } from "@playwright/test";
import axios from "axios";
import * as XLSX from "xlsx";

import { POST } from "../src/app/api/combine-excel/route";

function createStatusWorkbookBuffer(statusText) {
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet([
        ["DANH SACH HOA DON"],
        ["Ket qua kiem tra hoa don"],
        [statusText],
    ]);

    XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");

    return XLSX.write(workbook, {
        type: "array",
        bookType: "xlsx",
    });
}

function readSheetStatus(workbook, sheetName) {
    const worksheet = workbook.Sheets[sheetName];
    expect(worksheet, `${sheetName} sheet should exist`).toBeTruthy();

    const rows = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        blankrows: false,
    });

    return rows[2]?.[0];
}

function statusTextForUrl(url) {
    const decodedUrl = decodeURIComponent(url);

    if (decodedUrl.includes("ttxly==5")) {
        return "Da cap ma hoa don";
    }

    if (decodedUrl.includes("ttxly==6")) {
        return "Tong cuc thue da nhan khong ma";
    }

    if (decodedUrl.includes("/api/sco-query/")) {
        return "May tinh tien";
    }

    return "MIXED WITHOUT STATUS FILTER";
}

test("Download Combined Workbook keeps status 5 and status 6 in separate worksheets", async () => {
    const originalGet = axios.get;
    const requestedUrls = [];

    axios.get = async (url) => {
        requestedUrls.push(url);

        return {
            data: createStatusWorkbookBuffer(statusTextForUrl(url)),
            status: 200,
            statusText: "OK",
            headers: {},
            config: {},
        };
    };

    try {
        const response = await POST({
            json: async () => ({
                token: "test-token",
                queryParams: {
                    search: "tdlap=ge=01/06/2026T00:00:00;tdlap=le=30/06/2026T23:59:59",
                },
                dateRange: {
                    startDate: "2026-06-01T00:00:00.000Z",
                    endDate: "2026-06-30T23:59:59.000Z",
                },
            }),
        });

        expect(response.status).toBe(200);

        const combinedWorkbook = XLSX.read(await response.arrayBuffer(), {
            type: "array",
        });

        expect(requestedUrls.map((url) => decodeURIComponent(url))).toEqual([
            expect.stringContaining("ttxly==5"),
            expect.stringContaining("ttxly==6"),
            expect.stringContaining("ttxly==8"),
        ]);
        expect(decodeURIComponent(requestedUrls[2])).toContain("/api/sco-query/");
        expect(readSheetStatus(combinedWorkbook, "Co ma")).toBe(
            "Da cap ma hoa don",
        );
        expect(readSheetStatus(combinedWorkbook, "Khong ma")).toBe(
            "Tong cuc thue da nhan khong ma",
        );
        expect(readSheetStatus(combinedWorkbook, "May tinh tien")).toBe(
            "May tinh tien",
        );
    } finally {
        axios.get = originalGet;
    }
});
