import requests
from bs4 import BeautifulSoup
import pandas as pd
import os
import time
import re
import urllib3

urllib3.disable_warnings(
    urllib3.exceptions.InsecureRequestWarning
)

BASE_URL = "https://prgi.gov.in/test/test/verified-titles"

OUTPUT_CSV = "PRGI_Registered_Titles.csv"
OUTPUT_XLSX = "PRGI_Registered_Titles.xlsx"

# Start with 10 because this is the page size PRGI currently exposes
# in the public listing.
RECORDS_PER_PAGE = 100

# Increase this if PRGI has more records.
MAX_PAGES = 20000

# Wait between requests so we don't hammer the PRGI website.
DELAY = 0.5

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/151.0 Safari/537.36"
    )
}


# ---------------------------------------------------------
# CREATE SESSION
# ---------------------------------------------------------

session = requests.Session()
session.headers.update(HEADERS)


# ---------------------------------------------------------
# CLEAN TEXT
# ---------------------------------------------------------

def clean_text(value):

    if value is None:
        return ""

    value = str(value)

    value = value.replace("\xa0", " ")

    value = re.sub(r"\s+", " ", value)

    return value.strip()


# ---------------------------------------------------------
# DOWNLOAD PAGE
# ---------------------------------------------------------

def download_page(page_number):

    params = {
        "page": page_number,
        "items_per_page": RECORDS_PER_PAGE
    }

    for attempt in range(5):

        try:

            response = session.get(
                BASE_URL,
                params=params,
                timeout=60,
                verify=False
            )

            if response.status_code == 200:

                return response.text

            print(
                f"HTTP {response.status_code} "
                f"on page {page_number}"
            )

        except Exception as e:

            print(
                f"Error on page {page_number}: {e}"
            )

        wait_time = 2 ** attempt

        print(
            f"Retrying in {wait_time} seconds..."
        )

        time.sleep(wait_time)

    return None


# ---------------------------------------------------------
# FIND PRGI TABLE
# ---------------------------------------------------------

def extract_table(html):

    soup = BeautifulSoup(
        html,
        "html.parser"
    )

    tables = soup.find_all("table")

    for table in tables:
        
        # Grab all text from the entire table and make it lowercase
        table_text = table.get_text(" ", strip=True).lower()

        # If these words exist anywhere in the table, it is the right one
        if "title" in table_text and "registration number" in table_text:
            
            return table

    return None


# ---------------------------------------------------------
# PARSE TABLE
# ---------------------------------------------------------

def parse_table(table):

    rows = []

    for tr in table.find_all("tr"):

        cells = tr.find_all(
            ["td", "th"]
        )

        values = [
            clean_text(
                cell.get_text(" ", strip=True)
            )
            for cell in cells
        ]

        if not values:
            continue

        rows.append(values)

    if len(rows) <= 1:
        return pd.DataFrame()

    # Find the real header row automatically
    header_index = 0
    for i, row in enumerate(rows):
        
        row_string = " ".join(row).lower()
        
        if "title" in row_string and "registration number" in row_string:
            header_index = i
            break

    # Set the header and the data
    header = rows[header_index]
    data = rows[header_index + 1:]

    # Make every row the same length
    width = len(header)

    cleaned_rows = []

    for row in data:

        if len(row) < width:
            row += [""] * (width - len(row))

        elif len(row) > width:
            row = row[:width]

        cleaned_rows.append(row)

    df = pd.DataFrame(
        cleaned_rows,
        columns=header
    )

    return df


# ---------------------------------------------------------
# NORMALIZE COLUMN NAMES
# ---------------------------------------------------------

def normalize_columns(df):

    new_columns = []

    for column in df.columns:

        column = clean_text(column)

        column = column.lower()

        column = column.replace(
            "\n",
            " "
        )

        column = re.sub(
            r"\s+",
            " ",
            column
        )

        new_columns.append(
            column
        )

    df.columns = new_columns

    return df


# ---------------------------------------------------------
# FIND COLUMN
# ---------------------------------------------------------

def find_column(df, possible_names):

    for column in df.columns:

        for name in possible_names:

            if name in column:

                return column

    return None


# ---------------------------------------------------------
# CONVERT TO STANDARD FORMAT
# ---------------------------------------------------------

def standardize(df):

    df = normalize_columns(df)

    title_col = find_column(
        df,
        ["title"]
    )

    registration_col = find_column(
        df,
        [
            "registration number",
            "registration no",
            "registration"
        ]
    )

    date_col = find_column(
        df,
        [
            "registration date",
            "date"
        ]
    )

    language_col = find_column(
        df,
        ["language"]
    )

    periodicity_col = find_column(
        df,
        ["periodicity"]
    )

    publisher_col = find_column(
        df,
        ["publisher"]
    )

    owner_col = find_column(
        df,
        ["owner"]
    )

    state_col = find_column(
        df,
        [
            "publication state",
            "state"
        ]
    )

    district_col = find_column(
        df,
        [
            "publication district",
            "district"
        ]
    )

    result = pd.DataFrame()

    result["Title"] = (
        df[title_col]
        if title_col
        else ""
    )

    result["Registration Number"] = (
        df[registration_col]
        if registration_col
        else ""
    )

    result["Registration Date"] = (
        df[date_col]
        if date_col
        else ""
    )

    result["Language"] = (
        df[language_col]
        if language_col
        else ""
    )

    result["Periodicity"] = (
        df[periodicity_col]
        if periodicity_col
        else ""
    )

    result["Publisher"] = (
        df[publisher_col]
        if publisher_col
        else ""
    )

    result["Owner"] = (
        df[owner_col]
        if owner_col
        else ""
    )

    result["Publication State"] = (
        df[state_col]
        if state_col
        else ""
    )

    result["Publication District"] = (
        df[district_col]
        if district_col
        else ""
    )

    return result


# ---------------------------------------------------------
# LOAD EXISTING DATA
# ---------------------------------------------------------

if os.path.exists(OUTPUT_CSV):

    print(
        "Existing database found."
    )

    database = pd.read_csv(
        OUTPUT_CSV,
        dtype=str
    )

    database = database.fillna("")

    print(
        f"Existing records: "
        f"{len(database):,}"
    )

else:

    database = pd.DataFrame(
        columns=[
            "Title",
            "Registration Number",
            "Registration Date",
            "Language",
            "Periodicity",
            "Publisher",
            "Owner",
            "Publication State",
            "Publication District"
        ]
    )


# ---------------------------------------------------------
# DOWNLOAD ALL PAGES
# ---------------------------------------------------------

START_PAGE = 0

for page in range(START_PAGE, MAX_PAGES):

    print(
        f"\nDownloading page {page}..."
    )

    html = download_page(page)

    if html is None:

        print(
            "Could not download page."
        )

        print(
            "Stopping safely."
        )

        break

    table = extract_table(html)

    if table is None:

        print(
            "No PRGI table found."
        )

        print(
            "This may be the end of the database."
        )

        break

    df = parse_table(table)

    if df.empty:

        print(
            "No records found."
        )

        break

    df = standardize(df)

    df["Status"] = "Ceased"

    # Remove completely empty rows
    df = df[
        df["Registration Number"]
        .astype(str)
        .str.strip()
        != ""
    ]

    print(
        f"Records on page: {len(df)}"
    )

    # -----------------------------------------------------
    # ADD TO DATABASE
    # -----------------------------------------------------

    database = pd.concat(
        [
            database,
            df
        ],
        ignore_index=True
    )

    # -----------------------------------------------------
    # REMOVE DUPLICATES
    #
    # Registration Number is the primary unique identifier.
    # -----------------------------------------------------

    database[
        "Registration Number"
    ] = database[
        "Registration Number"
    ].astype(str).str.strip()

    database = database.drop_duplicates(
        subset=[
            "Registration Number"
        ],
        keep="first"
    )

    # -----------------------------------------------------
    # SECONDARY DUPLICATE CHECK
    #
    # This catches exact duplicate rows that might not have
    # a registration number.
    # -----------------------------------------------------

    database = database.drop_duplicates(
        keep="first"
    )

    # -----------------------------------------------------
    # SAVE AFTER EVERY PAGE
    #
    # This means if the program stops at page 8,000,
    # you don't lose pages 1-7,999.
    # -----------------------------------------------------

    database.to_csv(
        OUTPUT_CSV,
        index=False,
        encoding="utf-8-sig"
    )

    print(
        f"Unique records so far: "
        f"{len(database):,}"
    )

    time.sleep(DELAY)


# ---------------------------------------------------------
# FINAL CLEANUP
# ---------------------------------------------------------

database = database.fillna("")

# Primary deduplication
database = database.drop_duplicates(
    subset=[
        "Registration Number"
    ],
    keep="first"
)

# Remove completely identical records
database = database.drop_duplicates(
    keep="first"
)

# Sort
database = database.sort_values(
    by=[
        "Registration Number"
    ],
    na_position="last"
)

# Final CSV
database.to_csv(
    OUTPUT_CSV,
    index=False,
    encoding="utf-8-sig"
)

if page % 100 == 0:
    database.to_excel(
        OUTPUT_XLSX,
        index=False
    )

# Excel copy
database.to_excel(
    OUTPUT_XLSX,
    index=False
)

print("\n====================================")
print("DOWNLOAD COMPLETE")
print("====================================")

print(
    f"Total unique records: "
    f"{len(database):,}"
)

print(
    f"CSV: {OUTPUT_CSV}"
)

print(
    f"Excel: {OUTPUT_XLSX}"
)