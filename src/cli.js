#!/usr/bin/env node

"use strict";

var fs = require("fs");
var path = require("path");

var API_KEY = process.env.OPENAI_API_KEY;
var API_BASE = process.env.OPENAI_API_BASE || "https://api.openai.com/v1";
var MODEL = process.env.LOGLENS_MODEL || "gpt-4o-mini";

function readFile(filepath, maxLines) {
    try {
        var content = fs.readFileSync(filepath, "utf-8");
        var lines = content.split("\n");
        if (maxLines && lines.length > maxLines) {
            console.log("[loglens] File has " + lines.length + " lines. Analyzing last " + maxLines + " lines...");
            lines = lines.slice(-maxLines);
        }
        return { lines: lines, total: content.split("\n").length };
    } catch (e) {
        throw new Error("Cannot read: " + filepath + " (" + e.message + ")");
    }
}

function preAnalyze(lines) {
    var stats = { total: lines.length, errors: 0, warnings: 0, uniquePatterns: {} };
    var errorKeywords = ["error", "fail", "exception", "fatal", "critical", "panic", "traceback", "stack trace"];
    var warnKeywords = ["warn", "warning", "deprecated", "timeout", "retry"];

    for (var i = 0; i < lines.length; i++) {
        var lower = lines[i].toLowerCase();
        for (var j = 0; j < errorKeywords.length; j++) {
            if (lower.indexOf(errorKeywords[j]) !== -1) { stats.errors++; break; }
        }
        for (var k = 0; k < warnKeywords.length; k++) {
            if (lower.indexOf(warnKeywords[k]) !== -1) { stats.warnings++; break; }
        }
    }
    return stats;
}

async function callLLM(prompt) {
    if (!API_KEY) throw new Error("OPENAI_API_KEY not set.");
    var resp = await fetch(API_BASE + "/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + API_KEY },
        body: JSON.stringify({
            model: MODEL,
            messages: [
                { role: "system", content: "You are a senior DevOps engineer specialized in log analysis. Analyze log files and produce concise, actionable reports." },
                { role: "user", content: prompt }
            ],
            max_tokens: 1200,
            temperature: 0.3
        })
    });
    if (!resp.ok) {
        var err = await resp.text();
        throw new Error("API error " + resp.status + ": " + err.slice(0, 200));
    }
    var data = await resp.json();
    return data.choices[0].message.content;
}

async function main() {
    var args = process.argv.slice(2);

    if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
        console.log("\nloglens -- AI Log File Analyzer\n");
        console.log("Usage:");
        console.log("  loglens <file>              Analyze a log file");
        console.log("  loglens <file> --lines 200   Analyze last 200 lines only");
        console.log("  loglens <file> --errors      Show only errors and critical issues");
        console.log("  loglens <file> --output f    Save report to file\n");
        console.log("Environment:");
        console.log("  OPENAI_API_KEY      Required");
        console.log("  LOGLENS_MODEL       Default: gpt-4o-mini\n");
        return;
    }

    var filepath = args[0];
    var maxLines = null;
    var errorsOnly = false;
    var outputFile = null;

    for (var i = 1; i < args.length; i++) {
        if (args[i] === "--lines" && args[i + 1]) { maxLines = parseInt(args[i + 1]); i++; }
        else if (args[i] === "--errors") { errorsOnly = true; }
        else if (args[i] === "--output" && args[i + 1]) { outputFile = args[i + 1]; i++; }
    }

    if (!fs.existsSync(filepath)) { console.log("[loglens] File not found: " + filepath); return; }

    try {
        console.log("[loglens] Reading " + filepath + "...");
        var data = readFile(filepath, maxLines || 5000);
        var stats = preAnalyze(data.lines);
        var sampleSize = Math.min(data.lines.length, 2000);
        var sample = data.lines.slice(0, sampleSize).join("\n");
        if (errorsOnly) {
            sample = data.lines.filter(function(l) {
                var lo = l.toLowerCase();
                return lo.indexOf("error") !== -1 || lo.indexOf("fail") !== -1 || lo.indexOf("exception") !== -1;
            }).slice(0, 500).join("\n") || "(no error lines found)";
        }

        console.log("[loglens] Total lines: " + data.total + " | Analyzing: " + sampleSize + " lines");
        console.log("[loglens] Pre-scan: " + stats.errors + " error(s), " + stats.warnings + " warning(s)");
        console.log("[loglens] Generating AI analysis...\n");

        var prompt = "Analyze the following log file and provide:\n\n" +
            "1. **Summary** (1-2 sentences: what happened, overall health)\n" +
            "2. **Top Errors** (list the 3-5 most important errors with their frequencies)\n" +
            "3. **Patterns** (any recurring patterns, spikes, or anomalies)\n" +
            "4. **Root Cause** (likely root cause if identifiable)\n" +
            "5. **Recommendations** (2-3 actionable suggestions)\n\n" +
            "Log file preview:\n```\n" + sample + "\n```\n\n" +
            "Pre-scan results: " + stats.errors + " errors, " + stats.warnings + " warnings in " + data.total + " total lines.";

        var report = await callLLM(prompt);

        console.log("=".repeat(60));
        console.log("  LOGLENS ANALYSIS REPORT");
        console.log("=".repeat(60));
        console.log(report);
        console.log("=".repeat(60));

        if (outputFile) {
            var header = "LOGLENS ANALYSIS REPORT\n" + "=".repeat(60) + "\nFile: " + filepath + "\n" + "=".repeat(60) + "\n\n";
            fs.writeFileSync(outputFile, header + report, "utf-8");
            console.log("\n[loglens] Report saved to " + outputFile);
        }

    } catch (e) {
        console.error("[loglens] Error: " + e.message);
    }
}

main();
