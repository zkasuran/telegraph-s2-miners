// Published measured columns only; see source card for attribution and changes.
export default {
  "source_url": "https://zenodo.org/records/11372221",
  "download_url": "https://zenodo.org/api/records/11372221/files/ServerPowerModel-Paper-V1.pdf/content",
  "doi": "10.5281/zenodo.11372221",
  "title": "Development of a Power Model for OCP Servers based on IPMI Data",
  "authors": [
    "Sibel Yilmaz",
    "Mustafa Kuzay",
    "Oguzhan Herkiloglu",
    "Cagatay Yilmaz",
    "Ender Demirel"
  ],
  "license": "CC-BY-4.0",
  "license_url": "https://creativecommons.org/licenses/by/4.0/",
  "published_at": "2024-05-28",
  "scope": "Historical experimental OCP server measurements at Empa, not live facility measurements. Collection timestamps and PUE are not supplied in the tables.",
  "transcription": "Table 1, page 3: measured server power and explicitly CPU-1 temperature only. Table 5, page 6: only the Measured Data columns, not the adjacent calculated/model columns. All rows retained.",
  "independent_confirmation": "No independent measurement publication for these experimental rows was identified. Zenodo metadata and its checksum confirm the paper and licence, not independent numerical measurements.",
  "tables": {
    "1": [
      {
        "fdc_percent": 1,
        "power_w": 69.0,
        "temperature_c": 38.5,
        "cpu0_temperature_c": 35.0
      },
      {
        "fdc_percent": 10,
        "power_w": 69.0,
        "temperature_c": 34.53,
        "cpu0_temperature_c": 31.47
      },
      {
        "fdc_percent": 20,
        "power_w": 69.0,
        "temperature_c": 32.22,
        "cpu0_temperature_c": 39.68
      },
      {
        "fdc_percent": 30,
        "power_w": 69.0,
        "temperature_c": 30.46,
        "cpu0_temperature_c": 28.76
      },
      {
        "fdc_percent": 40,
        "power_w": 71.9,
        "temperature_c": 29.44,
        "cpu0_temperature_c": 28.14
      },
      {
        "fdc_percent": 50,
        "power_w": 72.51,
        "temperature_c": 28.71,
        "cpu0_temperature_c": 27.64
      },
      {
        "fdc_percent": 60,
        "power_w": 75.36,
        "temperature_c": 28.25,
        "cpu0_temperature_c": 27.32
      },
      {
        "fdc_percent": 70,
        "power_w": 80.9,
        "temperature_c": 27.78,
        "cpu0_temperature_c": 27.0
      },
      {
        "fdc_percent": 80,
        "power_w": 86.8,
        "temperature_c": 27.31,
        "cpu0_temperature_c": 26.68
      },
      {
        "fdc_percent": 90,
        "power_w": 92.9,
        "temperature_c": 27.25,
        "cpu0_temperature_c": 26.63
      },
      {
        "fdc_percent": 100,
        "power_w": 101.69,
        "temperature_c": 27.39,
        "cpu0_temperature_c": 26.78
      }
    ],
    "5": [
      {
        "fdc_percent": 10,
        "power_w": 215.3,
        "temperature_c": 66.7
      },
      {
        "fdc_percent": 20,
        "power_w": 214.32,
        "temperature_c": 61.95
      },
      {
        "fdc_percent": 30,
        "power_w": 212.34,
        "temperature_c": 52.41
      },
      {
        "fdc_percent": 40,
        "power_w": 209.29,
        "temperature_c": 48.31
      },
      {
        "fdc_percent": 50,
        "power_w": 210.41,
        "temperature_c": 45.68
      },
      {
        "fdc_percent": 60,
        "power_w": 215.44,
        "temperature_c": 43.8
      },
      {
        "fdc_percent": 70,
        "power_w": 216.76,
        "temperature_c": 42.88
      },
      {
        "fdc_percent": 80,
        "power_w": 222.51,
        "temperature_c": 41.49
      },
      {
        "fdc_percent": 90,
        "power_w": 229.42,
        "temperature_c": 40.92
      },
      {
        "fdc_percent": 100,
        "power_w": 236.9,
        "temperature_c": 40.27
      }
    ]
  },
  "methodology": {
    "experiment_duration_seconds": 600,
    "sampling_interval_seconds": 10,
    "statistic": "time-averaged experimental measurements",
    "source_page": 2,
    "exact_averaging_subwindow": "not specified; do not infer a timestamp or instantaneous sample"
  }
};
