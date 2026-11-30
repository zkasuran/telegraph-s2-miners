// SPDX-License-Identifier: Apache-2.0
// Copyright 2016 Hewlett-Packard Development Company, L.P.
// 2026-11-14 zkasuran: extracted literal B308/B312/B321 data from Bandit 1.8.6.
// Full licence and upstream notices retained in python-observations.mjs.
export const WEB_TRANSPORT_RULES = {
  "B308": {
    "id": "CWE-79",
    "calls": [
      "django.utils.safestring.mark_safe"
    ],
    "title": "Use of mark_safe() may expose cross-site scripting vulnerabilities and should be reviewed.",
    "severity": "MEDIUM",
    "source": "https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py",
    "guidance": "https://docs.djangoproject.com/en/5.2/ref/utils/#django.utils.safestring.mark_safe",
    "remediation_function": "django.utils.html.format_html",
    "remediation": "Similar to str.format, but pass all arguments through conditional_escape(), and call mark_safe() on the result. This function should be used instead of str.format or % interpolation to build up small HTML fragments.",
    "remediation_source": "https://github.com/django/django/blob/stable/5.2.x/django/utils/html.py",
    "remediation_licence": "BSD-3-Clause"
  },
  "B312": {
    "id": "CWE-319",
    "calls": [
      "telnetlib.Telnet"
    ],
    "title": "Telnet-related functions are being called. Telnet is considered insecure. Use SSH or some other encrypted protocol.",
    "severity": "HIGH",
    "source": "https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py",
    "guidance": "https://docs.python.org/3.12/library/telnetlib.html"
  },
  "B321": {
    "id": "CWE-319",
    "calls": [
      "ftplib.FTP"
    ],
    "title": "FTP-related functions are being called. FTP is considered insecure. Use SSH/SFTP/SCP or some other encrypted protocol.",
    "severity": "HIGH",
    "source": "https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py",
    "guidance": "https://docs.python.org/3/library/ftplib.html"
  }
};

/* Django format_html docstring excerpt, verbatim apart from whitespace.
Copyright (c) Django Software Foundation and individual contributors.
All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

    1. Redistributions of source code must retain the above copyright notice,
       this list of conditions and the following disclaimer.

    2. Redistributions in binary form must reproduce the above copyright
       notice, this list of conditions and the following disclaimer in the
       documentation and/or other materials provided with the distribution.

    3. Neither the name of Django nor the names of its contributors may be used
       to endorse or promote products derived from this software without
       specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR
ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON
ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/
