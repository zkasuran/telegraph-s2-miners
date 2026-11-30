// SPDX-License-Identifier: Apache-2.0
// Copyright 2016 Hewlett-Packard Development Company, L.P.
// 2026-11-14 zkasuran: literal B313/B314/B315/B316/B318/B319 data from Bandit 1.8.6.
// Complete upstream licence/notices retained in python-observations.mjs.
export const XML_RULES = {
  "B313": {
    "id": "CWE-20",
    "severity": "MEDIUM",
    "title": "Using {name} to parse untrusted XML data is known to be vulnerable to XML attacks. Replace {name} with its defusedxml equivalent function or make sure defusedxml.defuse_stdlib() is called",
    "calls": [
      "xml.etree.cElementTree.parse",
      "xml.etree.cElementTree.iterparse",
      "xml.etree.cElementTree.fromstring",
      "xml.etree.cElementTree.XMLParser"
    ],
    "source": "https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py",
    "guidance": "https://docs.python.org/3/library/xml.html#xml-security"
  },
  "B314": {
    "id": "CWE-20",
    "severity": "MEDIUM",
    "title": "Using {name} to parse untrusted XML data is known to be vulnerable to XML attacks. Replace {name} with its defusedxml equivalent function or make sure defusedxml.defuse_stdlib() is called",
    "calls": [
      "xml.etree.ElementTree.parse",
      "xml.etree.ElementTree.iterparse",
      "xml.etree.ElementTree.fromstring",
      "xml.etree.ElementTree.XMLParser"
    ],
    "source": "https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py",
    "guidance": "https://docs.python.org/3/library/xml.html#xml-security"
  },
  "B315": {
    "id": "CWE-20",
    "severity": "MEDIUM",
    "title": "Using {name} to parse untrusted XML data is known to be vulnerable to XML attacks. Replace {name} with its defusedxml equivalent function or make sure defusedxml.defuse_stdlib() is called",
    "calls": [
      "xml.sax.expatreader.create_parser"
    ],
    "source": "https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py",
    "guidance": "https://docs.python.org/3/library/xml.html#xml-security"
  },
  "B316": {
    "id": "CWE-20",
    "severity": "MEDIUM",
    "title": "Using {name} to parse untrusted XML data is known to be vulnerable to XML attacks. Replace {name} with its defusedxml equivalent function or make sure defusedxml.defuse_stdlib() is called",
    "calls": [
      "xml.dom.expatbuilder.parse",
      "xml.dom.expatbuilder.parseString"
    ],
    "source": "https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py",
    "guidance": "https://docs.python.org/3/library/xml.html#xml-security"
  },
  "B318": {
    "id": "CWE-20",
    "severity": "MEDIUM",
    "title": "Using {name} to parse untrusted XML data is known to be vulnerable to XML attacks. Replace {name} with its defusedxml equivalent function or make sure defusedxml.defuse_stdlib() is called",
    "calls": [
      "xml.dom.minidom.parse",
      "xml.dom.minidom.parseString"
    ],
    "source": "https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py",
    "guidance": "https://docs.python.org/3/library/xml.html#xml-security"
  },
  "B319": {
    "id": "CWE-20",
    "severity": "MEDIUM",
    "title": "Using {name} to parse untrusted XML data is known to be vulnerable to XML attacks. Replace {name} with its defusedxml equivalent function or make sure defusedxml.defuse_stdlib() is called",
    "calls": [
      "xml.dom.pulldom.parse",
      "xml.dom.pulldom.parseString"
    ],
    "source": "https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py",
    "guidance": "https://docs.python.org/3/library/xml.html#xml-security"
  }
};
