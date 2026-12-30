"""Prints the tests that failed on an Android phone in the way GitHub puts at the top of a run."""
import pathlib
import sys
import xml.etree.ElementTree as xml

for file in pathlib.Path(sys.argv[1]).rglob("TEST-*.xml"):
    for case in xml.parse(file).iter("testcase"):
        for failure in case.findall("failure"):
            first = (failure.text or failure.get("message") or "").strip().splitlines()[:1]
            print(f"::error::{case.get('name')}: {' '.join(first)[:400]}")
