# Requirements Document

## Introduction

PPP Sense Sostre is a dog rescue and adoption initiative (also presented as "Animals Sense Sostre"). This feature delivers a static, Spanish-only website hosted on GitHub Pages that showcases dogs available for adoption. The Website has a front page (index.html) with a photo carousel, a short touching headline and a call to action to the dogs page, and five sections reachable from a navigation bar placed at the top right of the header (a menu button on mobile): "Nuestra manada" (volunteer photos, what we do, volunteer requirements and the volunteering form, on its own page manada.html), "Nuestros besties" (filterable catalog of dog cards), "Adóptame" (the adoption process), "Ayúdanos" (ways to help) and "FAQ" (questions and answers about PPP dogs). Each dog also has a dedicated page with a gallery of photos and videos, name, year of arrival at the shelter, breed, sex, size, optional age, a short description, a "Cuéntame más" email button and an adoption button.

Dog data comes from a Google Sheet (one row per dog, read by column header name; name, sex, size, breed, arrival year and description are mandatory) and photos and videos come from a Google Drive folder named "pictures" that contains one folder per dog named YYYYMM_<dogname>. The Sheet, the "pictures" folder and the "voluntarios" folder (volunteer photos) live in one root Drive folder; the front page photos come from a dedicated hero folder. A GitHub Actions workflow, triggered manually with a period (YYYYMM) as input, fetches the data and the media of the dog folders of that period, the hero photos and the volunteer photos, and builds the site. Credentials and Drive and Sheet IDs are stored in GitHub Secrets. Instagram embeds are optional. The Instagram URL, TikTok URL, merch URLs, bank account data, logo and Bizum donation values are placeholders to be replaced later. The adoption Google Form URL, the volunteering form URL and the Amazon wish list URL are known and are configured as real values. The "Ayúdanos" page carries an ordered, configurable list of help blocks (Acoge, Adopta, Dona, Merch, Amazon wish list, Ven a ayudar).

All section copy is written as Spanish draft copy during development and is stored in one content configuration file, where each text carries a status ("borrador" or "revisado"), so the user can review and correct it later without code changes.

The adoption Google Form is routed to the addresses ppp.sensesostre@gmail.com and adopciones.ass@gmail.com. That routing is configured in Google Forms outside the Website and is out of scope of this feature. The adoption contact email of the Adoption page is addressed To adopciones.ass@gmail.com with blind copy (BCC) to ppp.sensesostre@gmail.com. The "Cuéntame más" email of the dog pages is addressed only To ppp.sensesostre@gmail.com, without blind copy.

The legal responsibility and liability of Animals Sense Sostre towards volunteers, and the legal content of the FAQ, must be reviewed by the user and the shelter before publishing. These reviews are out of scope for code and appear in the setup checklist.

Before any development, three static visual style mockups are produced and the user chooses one. The three mockups are variations of one direction: a black and white interface with strong contrast, where the dog photos and videos are the only colour. The chosen style then drives the Website styles.

## Glossary

- **Website**: The static Spanish-language site published on GitHub Pages.
- **Build_Workflow**: The GitHub Actions workflow that fetches data and media and generates and publishes the Website.
- **Site_Generator**: The build-time program run by the Build_Workflow that produces the static Website files.
- **Data_Sheet**: The Google Sheet (ID 1Sjf-C8ZpCOmsb36_XkhrhKorVv_cOpOxOEGJ-u7sDdM) containing one row per dog. Columns are read by header name (Spanish headers, compared ignoring letter case and accents), not by position. Required headers: Nombre, Sexo, Tamaño, Raza, Año de llegada (Arrival_Year) and Descripción. Optional headers: Edad (age in years, integer) and Instagram (Instagram post URL). The former column "Fecha de llegada" is replaced by "Año de llegada".
- **Arrival_Year**: The value of the Año de llegada column: a 4-digit year, greater than or equal to 1990 and not greater than the Build_Year.
- **Build_Year**: The calendar year of the Build_Date.
- **Raza**: The breed of a dog, read from the required Data_Sheet column Raza.
- **Drive_Root_Folder**: The Google Drive folder (ID 1JqmdQeMvwoADtHJI_e7mv89gItV9-wsp) that contains the Data_Sheet, the Pictures_Folder and the Volunteers_Folder.
- **Hero_Folder**: The dedicated Google Drive folder (ID 1izGEJ97lUwLzAVpgkD9LjyuhdjkjI9uz, stored as the GitHub Secret GOOGLE_HERO_FOLDER_ID) holding the photos of the Hero_Carousel.
- **Volunteers_Folder**: The folder named "voluntarios" inside the Drive_Root_Folder (ID stored as the GitHub Secret GOOGLE_VOLUNTEERS_FOLDER_ID) holding the volunteer photos.
- **Site_Photo_Folder**: The Hero_Folder or the Volunteers_Folder. Both accept only Image_Files.
- **Hero_Photo**: A photo of the Hero_Folder published in the Hero_Carousel.
- **Volunteer_Photo**: A photo of the Volunteers_Folder published in the volunteer grid of the Who_We_Are page.
- **Volunteer_Caption**: The optional name shown under a Volunteer_Photo, derived from the Drive file name without its extension, with underscores turned into spaces; empty WHEN the file name starts with an underscore.
- **Front_Page**: The page index.html, with the Hero_Carousel, the headline and the call to action to the Catalog. The Front_Page is not a Section_Page.
- **Hero_Carousel**: The photo carousel of the Front_Page.
- **Who_We_Are page**: The Section_Page "Nuestra manada" at manada.html.
- **Adoption page**: The Section_Page "Adóptame" at adopta.html.
- **How_To_Help page**: The Section_Page "Ayúdanos" at ayuda.html.
- **FAQ_Page**: The Section_Page "FAQ" at faq.html.
- **FAQ_Entry**: One entry of the ordered FAQ list of the Content_Config, made of a question, an answer and optional https links.
- **Content_Config**: The file config/content.json, part of the Placeholder_Config, holding every section text of the Website as Content_Entries, the FAQ_Entries and the Material item list.
- **Content_Entry**: One text of the Content_Config, identified by a text key and made of a text value and a Draft_Status.
- **Draft_Status**: The status field of a Content_Entry, either "borrador" (draft written by the AI, not yet reviewed) or "revisado" (reviewed by the user).
- **Volunteer_Form_URL**: The volunteering form URL https://forms.gle/1dnnH9YYvGz8Ch7y8, held in the Placeholder_Config as a real value.
- **Amazon_Wishlist_URL**: The Amazon wish list URL https://www.amazon.es/hz/wishlist/ls/1NMRGCHD5OHNP/ref=hz_ls_biz_ex, held in the Placeholder_Config as a real value.
- **Pictures_Folder**: The folder named "pictures" (ID 1DbZ_JHl3CABVR-sT3FGjUB3ivK1xcujq) inside the Drive_Root_Folder, which holds one Dog_Folder per dog and period.
- **Period**: A string YYYYMM made of a four-digit year and a two-digit month from 01 to 12, for example 202612, passed as input to the Build_Workflow.
- **Dog_Folder**: A folder inside the Pictures_Folder named YYYYMM_<dogname> (accents allowed, for example "202612_roïbos"), holding the photos and videos of one dog. The Dog_Name_Part is the text after the first underscore and is matched to the Nombre value of the Data_Sheet.
- **Dog_Name_Part**: The remainder of a Dog_Folder name after the first underscore.
- **Image_File**: A file in a Dog_Folder or a Site_Photo_Folder whose extension is jpg, jpeg, png or webp (case-insensitive) and whose Drive mimeType is the one paired with that extension (image/jpeg for jpg and jpeg, image/png for png, image/webp for webp).
- **Video_File**: A file in a Dog_Folder whose extension is mp4 or webm (case-insensitive) and whose Drive mimeType is the one paired with that extension (video/mp4 for mp4, video/webm for webm).
- **Media_Allowlist**: The closed set of accepted file types made of the Image_File and Video_File definitions. Every file outside the Media_Allowlist is a Skipped_File.
- **MOV_File**: A file with extension mov, or with mimeType video/quicktime. The Site_Generator does not support MOV_Files (typical iPhone videos). Automatic HEIC and MOV conversion is deliberately deferred to a possible future version.
- **Volunteer_Guide**: The short, non-technical Spanish document "Guía para voluntarios" explaining how to prepare and upload photos and videos and how to publish the Website.
- **Skipped_File**: A file or folder found in the Pictures_Folder, in a Dog_Folder or in a Site_Photo_Folder that is not accepted for download and publication, such as a file outside the Media_Allowlist, a loose file in the Pictures_Folder, a folder of the Pictures_Folder whose name does not match YYYYMM_<dogname>, a nested subfolder of a Dog_Folder, or an image that fails decoding.
- **HEIC_File**: A file with extension heic or heif, or with mimeType image/heic or image/heif. The Site_Generator does not support HEIC_Files, because the prebuilt image library used by the Site_Generator cannot decode them.
- **Dog_Slug**: The URL-safe identifier of a dog, made of lowercase letters a-z, digits and hyphens, derived from the dog name and unique among all dogs.
- **Dog_Card**: The element in the Catalog showing the first photo of one dog as a big main photo and the name of the dog, and linking to the Dog_Page of that dog.
- **Dog_Page**: The dedicated page of one dog, generated at dogs/{Dog_Slug}.html.
- **Catalog**: The Section_Page "Nuestros besties" at perros.html, listing all Dog_Cards.
- **Section_Page**: One of the five main pages of the Website: Who_We_Are page, Catalog, Adoption page, How_To_Help page and FAQ_Page.
- **Navigation_Bar**: The set of five links, one per Section_Page, shown on every page at the top right of the header on desktop and behind the Menu_Button on mobile.
- **Menu_Button**: The header button that shows and hides the Navigation_Bar WHILE the viewport width is below 768 pixels.
- **Brand_Link**: The header logo and Main_Brand name, linking to the Front_Page.
- **Filter_Panel**: The Catalog control that restricts displayed Dog_Cards by sex, size and time at shelter.
- **Time_Range**: A time-at-shelter bucket computed at build time from the whole number of years Build_Year minus Arrival_Year: "Menos de 1 año" (0), "1-2 años" (1 or 2), "3-5 años" (3 to 5) and "Más de 5 años" (6 or more).
- **Build_Date**: The calendar date on which the Site_Generator runs.
- **Placeholder**: A clearly marked configurable value or content block, to be replaced later, for Instagram URL, TikTok URL, foster form URL, merch URLs, bank and Bizum data, section texts, navigation labels or logo.
- **Placeholder_Config**: The repository configuration made of two files: config/placeholders.json (Placeholder values, URLs, contacts, navigation labels and Help_Block structure, including the Contact_Email, the Adoption_To and the Adoption_Bcc) and the Content_Config (config/content.json, all section copy).
- **Contact_Email**: The address ppp.sensesostre@gmail.com, also the only recipient of the "Cuéntame más" email of the Dog_Page and of the Acoge Help_Block email.
- **Adoption_To**: The address adopciones.ass@gmail.com, the To recipient of the adoption contact email of the Adoption page.
- **Adoption_Bcc**: The address ppp.sensesostre@gmail.com, the blind copy (BCC) recipient of the adoption contact email of the Adoption page.
- **Adoption_Form_URL**: The Google Form URL https://docs.google.com/forms/d/e/1FAIpQLSeNMTdeKhqDPrkiwBxdttGKsJVA_0pEEgzQ3N3pS_KOaM0PUA/viewform?c=0&w=1&pli=1, held in the Placeholder_Config as a real value.
- **TikTok_URL**: The https URL of the TikTok profile, held in the Placeholder_Config (placeholder until provided).
- **Help_Block**: One entry of the ordered Help_Blocks list in the Placeholder_Config, made of a title, a short text and optional links or buttons. The initial Help_Blocks, in order, are Acoge (fostering), Adopta, Dona (with the Bizum, bank transfer and Material sub-blocks), Merch, Amazon wish list and Ven a ayudar (volunteering).
- **Internal_Page_Link**: A Help_Block link whose target is one of the fixed Website page file names index.html, manada.html, perros.html, adopta.html, ayuda.html or faq.html. Every other Help_Block link is an external link.
- **Material_Items**: The configurable list of needed in-kind donation items, held as text in the Content_Config and shown in the Material sub-block.
- **Bank_Transfer_Data**: The IBAN, beneficiary and concept held in the Placeholder_Config for the bank transfer Help_Block.
- **Placeholder_IBAN**: An IBAN value that contains the text "placeholder" (case-insensitive), used until the real IBAN is provided.
- **Bizum URL**: The optional https URL held in the Placeholder_Config, for example a Bizum donation page or a payment link, because Bizum has no universal public web URL.
- **Bizum_Identifier**: The text that identifies the shelter in Bizum, either a phone number or an ONG donation code, held in the Placeholder_Config.
- **Bizum_Concept**: The reference text the donor writes in the Bizum payment, for example "Donativo PPP Sense Sostre", held in the Placeholder_Config.
- **Main_Brand**: The name "PPP Sense Sostre".
- **Secondary_Brand**: The name "Animals Sense Sostre".
- **CSP**: A Content-Security-Policy declared in a meta element of each page.
- **Style_Option**: One of the three static HTML/CSS mockups produced in the design-options folder for the visual style.
- **Monochrome_Palette**: The set of colours made only of black, white and neutral greys (equal red, green and blue values), used for every interface element of the Website.
- **Style_Direction**: The inspirational visual direction chosen by the user: black and white contrasts for the interface, with photos in colour.
- **Visitor**: A person browsing the Website.
- **Maintainer**: A person who triggers the Build_Workflow and manages the repository.

## Requirements

### Requirement 1: Manual build trigger

**User Story:** As a Maintainer, I want to trigger the build manually with a period (YYYYMM), so that I can publish the dogs of a specific month.

#### Acceptance Criteria

1. THE Build_Workflow SHALL support the workflow_dispatch trigger with one required input named "period" holding the Period.
2. WHEN the Build_Workflow is triggered, THE Build_Workflow SHALL run the Site_Generator using the provided Period.
3. IF the provided Period does not match the pattern YYYYMM (four-digit year followed by a month from 01 to 12), THEN THE Build_Workflow SHALL fail with an error message stating the expected pattern.
4. IF the Pictures_Folder contains no Dog_Folder whose name starts with the provided Period followed by an underscore, THEN THE Build_Workflow SHALL fail with an error message containing the provided Period.
5. WHEN the Site_Generator completes successfully, THE Build_Workflow SHALL publish the generated Website to GitHub Pages.
6. IF the Site_Generator fails, THEN THE Build_Workflow SHALL leave the previously published Website unchanged.

### Requirement 2: Credential protection

**User Story:** As a Maintainer, I want Google credentials kept in GitHub Secrets, so that no sensitive data is exposed in the repository or the Website.

#### Acceptance Criteria

1. THE Build_Workflow SHALL read all Google API credentials, the Data_Sheet ID, the Pictures_Folder ID, the Hero_Folder ID (GOOGLE_HERO_FOLDER_ID) and the Volunteers_Folder ID (GOOGLE_VOLUNTEERS_FOLDER_ID) from GitHub Secrets.
2. THE Site_Generator SHALL exclude all credentials from the generated Website files.
3. IF a required GitHub Secret is missing, THEN THE Build_Workflow SHALL fail with an error message naming the missing secret.
4. THE Build_Workflow SHALL exclude credential values from workflow logs.

### Requirement 3: Dog data from Google Sheet

**User Story:** As a Maintainer, I want dog data read from a Google Sheet with a mandatory arrival year and breed, so that I can manage dogs without editing code and no dog lacks its year.

#### Acceptance Criteria

1. WHEN the Site_Generator runs, THE Site_Generator SHALL read every row of the Data_Sheet as one dog.
2. THE Site_Generator SHALL read the columns Nombre, Sexo, Tamaño, Raza, Año de llegada and Descripción for each dog, locating each column by its header name in the first row of the Data_Sheet, ignoring letter case and accents, and not by column position.
3. IF a Data_Sheet row lacks a Nombre value, THEN THE Site_Generator SHALL skip the row and report a warning identifying the row number.
4. IF the Año de llegada value of a row that has a name is missing or is not a valid Arrival_Year, THEN THE Site_Generator SHALL, after evaluating every row, terminate with a non-zero exit code and an error message listing the row number, the dog name and the Año de llegada value of every offending row.
5. IF the Data_Sheet cannot be read, THEN THE Site_Generator SHALL terminate with a non-zero exit code and an error message describing the failure.
6. WHERE the Data_Sheet contains the column Instagram, THE Site_Generator SHALL read the column value as the Instagram post URL of each dog.
7. IF one or more required headers (Nombre, Sexo, Tamaño, Raza, Año de llegada, Descripción) are missing from the first row of the Data_Sheet, THEN THE Site_Generator SHALL terminate with a non-zero exit code and an error message naming every missing header.
8. THE Site_Generator SHALL accept as Sexo only the values macho and hembra, compared ignoring letter case, accents and surrounding whitespace.
9. IF the Sexo value of a row that has a name is missing or is neither macho nor hembra, THEN THE Site_Generator SHALL, after evaluating every row, terminate with a non-zero exit code and an error message listing the row number, the dog name and the Sexo value of every offending row.
10. WHERE the Data_Sheet contains the column Edad, THE Site_Generator SHALL read the Edad value as the age in years of each dog, accepted only WHEN the value is a non-negative integer.
11. IF an Edad value is not a non-negative integer, THEN THE Site_Generator SHALL ignore the value and report a warning naming the row number and the dog name.
12. THE Site_Generator SHALL accept an Año de llegada value as a valid Arrival_Year only WHEN, after removing surrounding whitespace, the value consists of exactly 4 digits forming a year greater than or equal to 1990 and less than or equal to the Build_Year.
13. THE Site_Generator SHALL store the Raza value of each dog as the breed of the dog.

### Requirement 4: Photo matching from Google Drive

**User Story:** As a Maintainer, I want photos matched to dogs by folder name, so that each dog shows its own pictures.

#### Acceptance Criteria

1. WHEN the Site_Generator runs, THE Site_Generator SHALL list the folders inside the Pictures_Folder and SHALL use as Dog_Folders only those whose name matches YYYYMM_<dogname> and starts with the requested Period followed by an underscore.
2. THE Site_Generator SHALL associate each Dog_Folder with the Data_Sheet row whose Nombre equals the Dog_Name_Part of the Dog_Folder name, ignoring letter case, accents and surrounding whitespace (for example the folder "202612_roïbos" matches the Nombre "Roïbos").
3. THE Site_Generator SHALL download the Image_Files of each matched Dog_Folder and include them in the Website.
4. IF a Dog_Folder matches no Data_Sheet row, THEN THE Site_Generator SHALL report a warning naming the folder.
5. IF a Data_Sheet dog has no matching Dog_Folder or the Dog_Folder holds no images, THEN THE Site_Generator SHALL report a warning naming the dog and display a neutral placeholder image in the Dog_Card and the Dog_Page.
6. THE Site_Generator SHALL include the dogs of the Data_Sheet in the Website regardless of whether warnings were reported.
7. THE Site_Generator SHALL generate web-optimized image versions with a maximum width of 1600 pixels.
8. THE Site_Generator SHALL classify every file of a Dog_Folder as image, video or ignored using both the file extension and the Drive mimeType, and SHALL accept a file only WHEN the extension and the mimeType both belong to the same entry of the Media_Allowlist.
9. IF a file of a Dog_Folder is a Skipped_File because it is outside the Media_Allowlist or because its extension and mimeType disagree, THEN THE Site_Generator SHALL skip the file without downloading the file and SHALL report a warning naming the Dog_Folder, the file name and the reason.
10. WHEN the Site_Generator has downloaded an Image_File, THE Site_Generator SHALL verify that the downloaded content decodes as an image of the format paired with the extension, and IF the verification fails, THEN THE Site_Generator SHALL discard the content, exclude the file from the Website and report a warning naming the Dog_Folder and the file name.
11. IF a file is a HEIC_File, THEN THE Site_Generator SHALL skip the file without downloading the file and SHALL report a warning naming the Dog_Folder, the file name, stating that HEIC is not supported and telling the Maintainer to export the photo as JPEG or to set the iPhone option Camera > Formats > "Más compatible".
12. IF the Pictures_Folder contains a file that is not inside a Dog_Folder, THEN THE Site_Generator SHALL ignore the file without downloading the file and SHALL report a warning naming the file name.
13. IF a Dog_Folder contains a subfolder, THEN THE Site_Generator SHALL ignore the subfolder and the content of the subfolder and SHALL report a warning naming the Dog_Folder and the subfolder name.
14. THE Site_Generator SHALL generate the name of every output media file and SHALL use no part of the Drive file name in the output file name.
15. IF a file is a MOV_File, THEN THE Site_Generator SHALL skip the file without downloading the file and SHALL report a warning naming the Dog_Folder, the file name, stating that MOV is not supported and telling the Maintainer to export the video as MP4 or to set the iPhone option Camera > Formats > "Más compatible" (H.264).
16. THE Site_Generator SHALL write the actionable HEIC and MOV warnings to both the workflow log and the build summary output.
17. IF a folder of the Pictures_Folder starts with a YYYYMM_ prefix of a Period other than the requested Period, THEN THE Site_Generator SHALL ignore the folder without reporting a warning.
18. IF a folder of the Pictures_Folder has a name that does not match the pattern YYYYMM_<dogname>, THEN THE Site_Generator SHALL ignore the folder and the content of the folder without downloading and SHALL report a warning naming the folder.

### Requirement 5: Dog cards in the catalog

**User Story:** As a Visitor, I want to see each dog as a card with its photo and name, so that I can pick a dog and open its page.

#### Acceptance Criteria

1. THE Catalog SHALL display one Dog_Card per dog.
2. THE Dog_Card SHALL display the first photo of the dog as a big main photo spanning the full card width, and the name of the dog.
3. WHEN the Visitor activates a Dog_Card, THE Website SHALL open the Dog_Page of that dog.
4. THE Website SHALL render the arrival of a dog as the text "En el refugio desde {Arrival_Year}" (this replaces the former DD/MM/YYYY arrival date format).
5. THE Site_Generator SHALL escape all Data_Sheet text before inserting the text into the Website pages.
6. WHERE a dog has a valid Edad value, THE Dog_Card SHALL display the age in years in the card details.

### Requirement 6: Catalog filtering

**User Story:** As a Visitor, I want to filter dogs by sex, size and time at shelter, so that I can find suitable dogs quickly.

#### Acceptance Criteria

1. THE Filter_Panel SHALL provide filters for sex, size and Time_Range.
2. THE Site_Generator SHALL build the sex and size filter options from the distinct values present in the Data_Sheet.
3. THE Site_Generator SHALL compute the Time_Range of each dog from the whole number of years equal to the Build_Year minus the Arrival_Year.
4. THE Site_Generator SHALL define the Time_Ranges as "Menos de 1 año" (0 years, same year), "1-2 años" (1 or 2 years), "3-5 años" (3 to 5 years) and "Más de 5 años" (6 years or more).
5. WHEN the Visitor selects filter values, THE Catalog SHALL display only the Dog_Cards that match every selected filter.
6. WHEN the Visitor clears all filters, THE Catalog SHALL display all Dog_Cards.
7. IF no Dog_Card matches the selected filters, THEN THE Catalog SHALL display a message stating that no dogs were found.
8. WHEN the Visitor changes a filter, THE Catalog SHALL update the displayed Dog_Cards without reloading the page.

### Requirement 7: Google Forms links

**User Story:** As a Visitor, I want to reach the adoption, foster and volunteer forms, so that I can get involved.

#### Acceptance Criteria

1. THE Website SHALL display links to the Google Forms for adoption, fostering and volunteering.
2. THE Placeholder_Config SHALL hold one URL value for each Google Form.
3. WHILE a Google Form URL in the Placeholder_Config is a Placeholder, THE Website SHALL display the corresponding link with the placeholder URL.
4. WHEN the Visitor activates a form link, THE Website SHALL open the form in a new browser tab.
5. THE Placeholder_Config SHALL hold the Adoption_Form_URL as the real adoption form value, and every link of the Website to the adoption form SHALL use that value.
6. THE Placeholder_Config SHALL hold the Volunteer_Form_URL as the real volunteering form value, and every link of the Website to the volunteering form SHALL use that value.

### Requirement 8: Who we are section ("Nuestra manada")

**User Story:** As a Visitor, I want to see who the volunteers are and what they do, so that I can trust the organization and join as a volunteer.

#### Acceptance Criteria

1. THE Website SHALL include a Who_We_Are page at manada.html presenting, in this order, a grid of Volunteer_Photos, a "Qué hacemos" text, a "¿Te unes?" block and a "¿Sigues interesado?" block.
2. THE Content_Config SHALL hold the Who_We_Are page texts: the "Qué hacemos" text, the "¿Te unes?" introduction, the list of volunteer requirements and the "¿Sigues interesado?" text.
3. WHILE a Who_We_Are text has the Draft_Status "borrador", THE Website SHALL display the draft text in Spanish.
4. THE Who_We_Are page SHALL display, in the "¿Sigues interesado?" block, a button linking to the Volunteer_Form_URL.
5. THE Who_We_Are page SHALL display an Instagram button with the text "Conoce nuestro día a día" linking to the Instagram URL from the Placeholder_Config.
6. THE Who_We_Are page SHALL display a TikTok button linking to the TikTok_URL from the Placeholder_Config.
7. WHEN the Visitor activates the Instagram button or the TikTok button of the Who_We_Are page, THE Website SHALL open the target in a new browser tab.
8. THE Who_We_Are page SHALL display every Volunteer_Photo in a grid, each with its Volunteer_Caption under the photo WHEN the Volunteer_Caption is not empty.
9. THE "¿Te unes?" block SHALL display the volunteer requirements from the Content_Config as a list, in configuration order.
10. WHEN the Visitor activates the "¿Sigues interesado?" button, THE Website SHALL open the Volunteer_Form_URL in a new browser tab with rel="noopener noreferrer".
11. THE Website SHALL provide for every Volunteer_Photo an alternative text equal to the Volunteer_Caption, or equal to "Voluntario/a de Animals Sense Sostre" WHEN the Volunteer_Caption is empty.
12. IF the Volunteers_Folder holds no accepted Image_File, THEN THE Who_We_Are page SHALL display the other blocks without the volunteer grid and THE Site_Generator SHALL report a warning stating that the Volunteers_Folder is empty.

### Requirement 9: Logo and Instagram

**User Story:** As a Visitor, I want to see the organization's logo and Instagram, so that I can recognize and follow PPP Sense Sostre.

#### Acceptance Criteria

1. THE Website SHALL display the logo in the page header.
2. THE Placeholder_Config SHALL hold the logo file path.
3. WHILE the logo is a Placeholder, THE Website SHALL display a neutral placeholder logo image.
4. THE Website SHALL display a link to the Instagram profile using the Instagram URL from the Placeholder_Config.
5. WHERE Instagram embeds are enabled in the Placeholder_Config, THE Website SHALL display an embedded Instagram feed on the Who_We_Are page.
6. WHILE Instagram embeds are disabled in the Placeholder_Config, THE Website SHALL display only the Instagram link.
7. IF the Instagram embed fails to load, THEN THE Website SHALL continue to display all other content and the Instagram link.

### Requirement 10: Spanish language and responsiveness

**User Story:** As a Visitor, I want the site in Spanish and usable on any device, so that I can use it comfortably.

#### Acceptance Criteria

1. THE Website SHALL present all fixed text in Spanish.
2. THE Website SHALL declare the page language as es in every page.
3. THE Website SHALL adapt the layout to viewport widths from 320 pixels to 1920 pixels without horizontal scrolling.
4. THE Website SHALL provide alternative text for every dog photo containing the dog name.
5. THE Website SHALL allow operation of the Navigation_Bar, the Menu_Button, the Filter_Panel, photo navigation, the Hero_Carousel controls, the FAQ_Page accordion and every button using the keyboard alone.
6. THE Website SHALL render every interface element (backgrounds, text, borders, buttons and icons) using only the Monochrome_Palette.
7. THE Website SHALL display every dog photo in full colour, with no desaturation, grayscale, sepia or other colour filter applied.
8. THE Website SHALL use a contrast ratio of at least 4.5:1 between normal-size text and its background, as required by WCAG 2.1 level AA.

### Requirement 11: Build report

**User Story:** As a Maintainer, I want a build report, so that I can detect data problems after each run.

#### Acceptance Criteria

1. WHEN the Site_Generator completes, THE Site_Generator SHALL write to the workflow log a summary containing the number of dogs published, the number of photos downloaded, the number of videos downloaded and the number of warnings.
2. THE Site_Generator SHALL write each warning to the workflow log with a message identifying the affected dog, folder, file or row.
3. WHEN the Site_Generator completes, THE Site_Generator SHALL include in the summary the number of Content_Entries whose Draft_Status is "borrador", and WHEN that number is greater than 0, THE Site_Generator SHALL report it as one warning without failing the build.

### Requirement 12: Site navigation

**User Story:** As a Visitor, I want a navigation bar with five clearly named sections at the top right of the header, so that I can move around the Website easily.

#### Acceptance Criteria

1. THE Website SHALL display the Navigation_Bar on every page with exactly five links, in this order: Who_We_Are page, Catalog, Adoption page, How_To_Help page, FAQ_Page.
2. THE Placeholder_Config SHALL hold the Spanish label of each Navigation_Bar link. The user has confirmed the labels: "Nuestra manada" (Who_We_Are page), "Nuestros besties" (Catalog; this label replaces "Ellos te esperan" everywhere), "Adóptame" (Adoption page), "Ayúdanos" (How_To_Help page) and "FAQ" (FAQ_Page).
3. WHILE a Section_Page is displayed, THE Navigation_Bar SHALL mark the link of that Section_Page as the current page.
4. WHILE a Dog_Page is displayed, THE Navigation_Bar SHALL mark the Catalog link as the current page.
5. WHEN the Visitor activates a Navigation_Bar link, THE Website SHALL open the corresponding Section_Page.
6. WHILE the viewport width is 768 pixels or more, THE Website SHALL display the Navigation_Bar at the top right of the header.
7. WHILE the viewport width is below 768 pixels, THE Website SHALL display the Menu_Button in the header and SHALL show the Navigation_Bar only after the Visitor activates the Menu_Button.
8. WHEN the Visitor activates the Menu_Button, THE Website SHALL toggle the visibility of the Navigation_Bar and SHALL set the aria-expanded attribute of the Menu_Button to the new visibility state.
9. THE header of every page SHALL display the Brand_Link, and WHEN the Visitor activates the Brand_Link, THE Website SHALL open the Front_Page.
10. WHILE the Front_Page is displayed, THE Navigation_Bar SHALL mark no link as the current page.

### Requirement 13: Adoption process section

**User Story:** As a Visitor, I want a short and direct explanation of the adoption process, so that I know what to do to adopt.

#### Acceptance Criteria

1. THE Adoption page SHALL present the adoption process as an ordered list of no more than 5 steps, each with a title and a short description.
2. THE Content_Config SHALL hold the title and description of each adoption step.
3. THE Adoption page SHALL display an "Quiero adoptar" button linking to the adoption Google Form.
4. WHEN the Visitor activates the "Quiero adoptar" button, THE Website SHALL open the adoption Google Form in a new browser tab.
5. THE Adoption page SHALL embed the adoption Google Form (Adoption_Form_URL) in an iframe.
6. THE Adoption page SHALL display a visible "Quiero adoptar" link to the Adoption_Form_URL that opens in a new browser tab, as a fallback for visitors for whom the embedded form does not load.
7. THE Adoption page SHALL display an adoption contact button that is a mailto link addressed To the Adoption_To and with the Adoption_Bcc as blind copy (BCC).

### Requirement 14: How to help section

**User Story:** As a Visitor, I want to know the ways I can help, so that I can choose how to collaborate.

#### Acceptance Criteria

1. THE Website SHALL include a How_To_Help page listing the ways of helping the organization.
2. THE Placeholder_Config SHALL hold the ways of helping as an ordered, non-exhaustive list of Help_Blocks, each made of a title, a short text and optional links or buttons, where every external link uses https and every other link is an Internal_Page_Link.
3. WHILE a How_To_Help text has the Draft_Status "borrador", THE Website SHALL display the draft text in Spanish.
4. THE How_To_Help page SHALL display a link to the fostering Google Form in the Acoge Help_Block and a link to the Volunteer_Form_URL in the Ven a ayudar Help_Block.
5. THE How_To_Help page SHALL display a donation block containing a short, emotive call to donate written in Spanish and a Bizum element.
6. THE Placeholder_Config SHALL hold a donations/bizum entry made of an optional Bizum URL, one Bizum_Identifier text and one Bizum_Concept text.
7. WHILE the Bizum values in the Placeholder_Config are Placeholders, THE Website SHALL display the placeholder values in the donation block.
8. THE How_To_Help page SHALL display the Bizum_Identifier and the Bizum_Concept as visible text that the Visitor can select and copy.
9. WHEN the Visitor activates the copy button of the donation block, THE Website SHALL copy the Bizum_Identifier to the clipboard of the Visitor.
10. WHERE a Bizum URL is configured, THE How_To_Help page SHALL display a donation link to the Bizum URL that opens in a new browser tab with rel="noopener noreferrer".
11. WHERE no Bizum URL is configured, THE How_To_Help page SHALL display the Bizum_Identifier and the Bizum_Concept without a donation link.
12. IF the Bizum URL is present and does not use the https scheme, THEN THE Site_Generator SHALL terminate with a non-zero exit code and an error naming the donations/bizum URL field.
13. THE How_To_Help page SHALL display the Help_Blocks in the order in which the Help_Blocks appear in the Placeholder_Config.
14. THE How_To_Help page SHALL display the Bizum donation block of criteria 5 to 12 as the first sub-block of the Dona Help_Block.
15. THE How_To_Help page SHALL display a merch Help_Block titled "Llévate nuestro merch" with three purchase buttons labelled "Calendario", "Tote bag" and "Sudadera".
16. THE Placeholder_Config SHALL hold one https URL for each merch purchase button, with placeholder values until the real URLs are provided.
17. WHEN the Visitor activates a merch purchase button, THE Website SHALL open the configured URL in a new browser tab with rel="noopener noreferrer".
18. THE How_To_Help page SHALL display, as the second sub-block of the Dona Help_Block, a bank transfer sub-block showing the IBAN, the beneficiary and the concept of the Bank_Transfer_Data as visible text that the Visitor can select and copy, and a copy button for the IBAN.
19. WHEN the Visitor activates the copy button of the bank transfer sub-block, THE Website SHALL copy the IBAN to the clipboard of the Visitor.
20. THE Placeholder_Config SHALL hold the Bank_Transfer_Data and a privacy note stating that, because the repository is public, only public data of the organisation account may be committed.
21. IF the configured IBAN is not a Placeholder_IBAN and is not a valid IBAN, THEN THE Site_Generator SHALL terminate with a non-zero exit code and an error naming the IBAN field.
22. THE Site_Generator SHALL treat an IBAN as valid only WHEN, after removing spaces and converting letters to upper case, the IBAN passes the mod-97 checksum and, for the country code ES, consists of "ES" followed by exactly 22 digits.
23. THE How_To_Help page SHALL display a volunteering Help_Block titled "Ven a ayudar" with a button "Ven al refugio" linking to the Volunteer_Form_URL.
24. THE How_To_Help page SHALL display an Amazon wish list Help_Block titled "Lista de deseos de Animals Sense Sostre" with a link to the Amazon_Wishlist_URL.
25. IF an external link or button URL of a Help_Block does not use the https scheme, or an internal link is not an Internal_Page_Link, THEN THE Site_Generator SHALL terminate with a non-zero exit code and an error naming the offending field.
26. THE Website SHALL open every external Help_Block link in a new browser tab with rel="noopener noreferrer", and every Internal_Page_Link in the same browser tab.
27. THE How_To_Help page SHALL display an Acoge Help_Block with a short text and a contact button that is a mailto link addressed only To the Contact_Email with the percent-encoded subject "Quiero ser casa de acogida".
28. THE How_To_Help page SHALL display an Adopta Help_Block with a short text and an Internal_Page_Link to adopta.html.
29. THE How_To_Help page SHALL display a Dona Help_Block containing, in this order, the Bizum sub-block, the bank transfer sub-block and the Material sub-block.
30. THE Material sub-block SHALL display a short text describing in-kind donations and the Material_Items from the Content_Config as a list, in configuration order.
31. THE Placeholder_Config SHALL hold the Amazon_Wishlist_URL as the real Amazon wish list value.
32. THE Placeholder_Config SHALL hold the initial Help_Blocks in this order: Acoge, Adopta, Dona, Merch, Amazon wish list, Ven a ayudar.

### Requirement 15: Dedicated dog page

**User Story:** As a Visitor, I want a dedicated page per dog with a gallery of photos and videos and its details, so that I can get to know the dog before contacting the organization.

#### Acceptance Criteria

1. THE Site_Generator SHALL generate one Dog_Page per dog at the path dogs/{Dog_Slug}.html.
2. THE Site_Generator SHALL derive each Dog_Slug from the dog name, using only lowercase letters a-z, digits and hyphens, and SHALL make each Dog_Slug unique among all dogs.
3. THE Dog_Page SHALL display the name, the text "En el refugio desde {Arrival_Year}", the Raza, the sex, the size, the description (for example "le encanta jugar" or "necesita ser hijo único") and the photos of the dog, and the age in years WHERE the dog has a valid Edad value.
4. WHEN a Dog_Page has more than one photo, THE Website SHALL allow the Visitor to view each photo.
5. THE Dog_Page SHALL display the Navigation_Bar and a link back to the Catalog.
6. THE Dog_Page SHALL display the videos of the dog as specified in Requirement 17.
7. WHEN a Dog_Page has exactly one photo, THE Dog_Page SHALL display the photo as a static image without gallery navigation controls or a viewer.

### Requirement 16: Contact and adoption buttons on the dog page

**User Story:** As a Visitor, I want to ask for more information about a dog or start its adoption from its page, so that I can take the next step quickly.

#### Acceptance Criteria

1. THE Dog_Page SHALL display a "Cuéntame más" button that is a mailto link addressed only To the Contact_Email (ppp.sensesostre@gmail.com).
2. THE Site_Generator SHALL prefill the subject of the "Cuéntame más" mailto link with a Spanish text containing the dog name.
3. WHEN the Sexo of the dog is hembra, THE Dog_Page SHALL label the button "Cuéntame más de ella".
4. WHEN the Sexo of the dog is macho, THE Dog_Page SHALL label the button "Cuéntame más de él".
5. IF the sex of the dog is neither hembra nor macho, THEN THE Dog_Page SHALL label the button "Cuéntame más de" followed by the dog name.
6. THE Site_Generator SHALL percent-encode every recipient, every blind copy recipient and the subject of every mailto link.
7. THE Dog_Page SHALL display a "Quiero adoptar" button linking to the Adoption_Form_URL and opening in a new browser tab.
8. THE Site_Generator SHALL produce the "Cuéntame más" mailto link with the subject as its only parameter, so that the link carries no bcc and no cc recipient.

### Requirement 17: Dog videos and Instagram embed

**User Story:** As a Visitor, I want to watch videos of a dog, so that I can see its personality.

#### Acceptance Criteria

1. THE Site_Generator SHALL download every Video_File of each matched Dog_Folder and include the Video_File in the Website.
2. THE Dog_Page SHALL display each Video_File in a video player with playback controls.
3. IF a Video_File is larger than 50 MiB and not larger than 100 MiB, THEN THE Site_Generator SHALL include the Video_File and report a warning naming the dog, the file and the file size.
4. IF a Video_File is larger than 100 MiB, THEN THE Site_Generator SHALL exclude the Video_File and report a warning naming the dog, the file and the file size.
5. IF a Dog_Folder contains a video file in a format other than mp4 or webm, THEN THE Site_Generator SHALL skip the file without downloading the file and report a warning naming the dog, the file and the reason, as specified in Requirement 4.
6. IF the total size of the generated Website exceeds 900 MiB, THEN THE Site_Generator SHALL report a warning stating the total size.
7. WHERE the Data_Sheet row of a dog holds a valid Instagram post URL and Instagram embeds are enabled in the Placeholder_Config, THE Dog_Page SHALL display the embedded Instagram post.
8. IF the Instagram post URL of a dog is not a valid Instagram post URL, THEN THE Site_Generator SHALL ignore the value and report a warning naming the dog.
9. IF the Instagram embed on a Dog_Page fails to load, THEN THE Dog_Page SHALL continue to display all other content.
10. IF the total size of the generated Website exceeds 1 GB, THEN THE Site_Generator SHALL fail the build with an error message stating the total size and the 1 GB GitHub Pages limit.

### Requirement 18: Branding and global contact elements

**User Story:** As a Visitor, I want to see the brand, a contact button and the Instagram button on every page, so that I can always reach the organization.

#### Acceptance Criteria

1. THE Website SHALL display the Main_Brand in the header of every page.
2. THE Website SHALL display the Secondary_Brand in the header and in the footer of every page.
3. THE Website SHALL display on every page a contact button that is a mailto link addressed to the Contact_Email.
4. THE Website SHALL display on every page an Instagram button linking to the Instagram URL from the Placeholder_Config.
5. THE Placeholder_Config SHALL hold the Contact_Email, the Adoption_To, the Adoption_Bcc, the Instagram URL and the TikTok_URL.
6. THE Website SHALL display on every page a TikTok button linking to the TikTok_URL, alongside the Instagram button.
7. THE Website SHALL display the Instagram and TikTok buttons as icon buttons with an accessible text name in the header of every page, and as labelled buttons ("Instagram" and "TikTok") in the footer of every page.
8. THE Website SHALL open the TikTok button target in a new browser tab with rel="noopener noreferrer".

### Requirement 19: High-quality responsive images

**User Story:** As a Visitor, I want sharp photos that load efficiently, so that I can see the dogs well on any device.

#### Acceptance Criteria

1. THE Site_Generator SHALL encode every stored photo with a quality setting of at least 90 on a scale from 1 to 100.
2. THE Site_Generator SHALL leave the width of a photo unchanged WHEN the photo width is 1600 pixels or less.
3. THE Site_Generator SHALL generate for each photo the variants of widths 400, 800, 1200 and 1600 pixels that do not exceed the photo width, plus a variant with the full resized width of the photo.
4. THE Website SHALL declare the variants of each photo with a srcset attribute and the width and height attributes of the photo.
5. THE Site_Generator SHALL apply the orientation stored in the photo metadata before resizing.
6. THE Site_Generator SHALL apply criteria 1 to 5 and the maximum width of Requirement 4.7 to every Hero_Photo and every Volunteer_Photo.

### Requirement 20: Security

**User Story:** As a Maintainer, I want the build and the Website protected against common threats, so that secrets, visitors and the repository are safe.

#### Acceptance Criteria

1. THE repository SHALL contain no credential values.
2. THE Site_Generator SHALL escape every text inserted into HTML, including text inserted into attribute values.
3. THE Site_Generator SHALL percent-encode every value inserted into a mailto link or into a URL query.
4. THE Website SHALL set rel="noopener noreferrer" on every link that opens in a new browser tab or that leads to an external site.
5. THE Site_Generator SHALL accept a URL from the Placeholder_Config only WHEN the URL uses the https scheme, and SHALL terminate with a non-zero exit code and an error naming the offending field otherwise.
6. THE repository SHALL pin every npm dependency to an exact version, SHALL commit the lock file, and THE Build_Workflow SHALL install dependencies with npm ci.
7. THE Build_Workflow SHALL reference every GitHub Action by full commit SHA.
8. THE Build_Workflow SHALL grant the contents read permission to the build job and SHALL grant the pages write and id-token write permissions only to the deploy job.
9. THE Build_Workflow SHALL pass the Period input to the Site_Generator through an environment variable.
10. THE Site_Generator SHALL request only read-only Google API scopes.
11. THE Website SHALL declare a CSP on every page that restricts scripts, styles, images, media and frames to the Website origin, with the exception of the Instagram embed origin WHEN Instagram embeds are enabled and the Google Forms origin (docs.google.com) on the Adoption page only, and that allows no inline scripts, no inline styles and no eval.
12. THE Site_Generator SHALL name every generated output file from the Dog_Slug and a sequence number and SHALL write every output file inside the output directory.
13. THE Site_Generator SHALL remove location metadata from every stored photo.
14. THE Website SHALL render every Instagram embed in an iframe with a sandbox attribute and a no-referrer policy.
15. THE Site_Generator SHALL download, process and publish only the files that belong to the Media_Allowlist, and SHALL treat every file that is not in the Media_Allowlist, including pdf, docx, txt, zip, executable, svg and html files, as a Skipped_File that is never downloaded, processed or published.
16. THE Site_Generator SHALL accept a file as image or video only WHEN the file extension and the Drive mimeType both belong to the same Media_Allowlist entry, and SHALL reject the file WHEN either value is outside the Media_Allowlist or the two values disagree.
17. WHEN the Site_Generator has downloaded an Image_File, THE Site_Generator SHALL publish the file only after the image library decodes the content as jpeg, png or webp, and SHALL re-encode the published image from the decoded pixels.
18. THE Website SHALL render the Adoption page form iframe with a sandbox attribute that allows only scripts, same-origin access, forms and popups, and with a no-referrer policy.
19. THE Site_Generator SHALL escape every Help_Block title, text, label and URL inserted into HTML, including attribute values.
20. THE repository SHALL contain only public data of the organisation in the Placeholder_Config, including the IBAN, because the repository is public.
21. THE Site_Generator SHALL name every Hero_Photo output file from the fixed prefix "hero" and a sequence number and every Volunteer_Photo output file from the fixed prefix "voluntario" and a sequence number, SHALL use no part of the Drive file name in any output file name, and SHALL write every such file inside the output directory.
22. THE Site_Generator SHALL escape every Volunteer_Caption, every Content_Entry text, every Material_Items entry and every FAQ_Entry question, answer and link label inserted into HTML, including attribute values.
23. THE Site_Generator SHALL accept a FAQ_Entry link only WHEN the link URL uses the https scheme, and SHALL terminate with a non-zero exit code and an error naming the offending field otherwise.

### Requirement 21: Style exploration

**User Story:** As the project owner, I want to choose the visual style from three mockups before development starts, so that the Website looks the way I want.

#### Acceptance Criteria

1. THE project SHALL include three distinct Style_Options in the design-options folder, each a static HTML file with its CSS, viewable by opening the file in a browser without a server.
2. THE Style_Options SHALL follow a sober, minimalist and elegant look, with the dogs as protagonists, designed mobile first and using placeholder dogs.
3. THE Style_Options SHALL each show the header with both brands, the Navigation_Bar, a set of Dog_Cards and an example of a Dog_Page with the "Cuéntame más" and "Quiero adoptar" buttons.
4. WHEN the three Style_Options are produced, THE project SHALL wait for the user to choose one Style_Option before any implementation task starts.
5. WHEN the user chooses a Style_Option, THE Website styles and page templates SHALL follow the chosen Style_Option.
6. THE Style_Options SHALL each follow the Style_Direction: a Monochrome_Palette interface (backgrounds, text, borders, buttons and icons) with strong contrast, where the dog photos and videos are the only colour elements on the page.
7. THE Style_Options SHALL be three variations within the Style_Direction, for example a white-dominant editorial variation, a black-dominant cinematic variation and a variation alternating black and white sections, and SHALL differ from each other in layout and typography only, not in colour palette.
8. THE Style_Options SHALL each show the Front_Page with the Hero_Carousel, its headline and its call to action, the five Navigation_Bar tabs ("Nuestra manada", "Nuestros besties", "Adóptame", "Ayúdanos", "FAQ") at the top right of the header with the Menu_Button on mobile, and an example of the FAQ_Page accordion.

### Requirement 22: Volunteer guide

**User Story:** As a volunteer, I want a short guide in Spanish, so that I can upload photos and videos and publish the Website without technical knowledge.

#### Acceptance Criteria

1. THE project SHALL include a Volunteer_Guide written in Spanish, either as a section of the README or as the file docs/guia-voluntarios.md.
2. THE Volunteer_Guide SHALL explain that every dog has a folder named YYYYMM_nombre inside the "pictures" folder (for example "202612_roïbos"), where YYYYMM is the period and nombre matches the dog name in the Data_Sheet ignoring case and accents.
3. THE Volunteer_Guide SHALL state that only jpg, png and webp photos and mp4 and webm videos are accepted.
4. THE Volunteer_Guide SHALL explain the iPhone setting Ajustes > Cámara > Formatos > "Más compatible" so that photos are taken as JPEG and videos as H.264.
5. THE Volunteer_Guide SHALL explain how to trigger the Build_Workflow in GitHub Actions entering the Period (YYYYMM).
6. THE Volunteer_Guide SHALL explain how to read the build warnings, including the HEIC and MOV warnings and the action to take for each.
7. THE Volunteer_Guide SHALL use short, non-technical language.
8. THE Volunteer_Guide SHALL explain the Data_Sheet columns: required Nombre, Sexo (macho or hembra), Tamaño, Raza, Año de llegada (4-digit year, from 1990 to the current year) and Descripción, and optional Edad and Instagram, and SHALL tell the Maintainer to add the columns Sexo, Raza and Año de llegada to the existing Data_Sheet and to replace any former "Fecha de llegada" column with "Año de llegada".
9. THE Volunteer_Guide SHALL document the Drive_Root_Folder ID, the Data_Sheet ID, the Pictures_Folder ID, the Hero_Folder ID and the Volunteers_Folder ID as the values to set in the GitHub Secrets, and SHALL state that the service account must have Viewer access to the Drive_Root_Folder, the Hero_Folder and the Data_Sheet.
10. THE Volunteer_Guide SHALL include a setup checklist of the items the Maintainer must provide or check before the first real build: Instagram URL, TikTok_URL, merch URLs, Bank_Transfer_Data, Bizum data, foster form URL, logo, a service account with Viewer access, the GitHub Secrets, the Hero_Folder and the Volunteers_Folder with their photos, the review of the draft texts of the Content_Config, the legal review of the responsibility and liability of Animals Sense Sostre towards volunteers, and the legal review of the FAQ content by the shelter.
11. THE Volunteer_Guide SHALL explain that the Hero_Folder holds the front page photos, that the "voluntarios" folder inside the Drive_Root_Folder holds the volunteer photos, and that the file name of a volunteer photo without its extension, with underscores turned into spaces, is shown as the name under the photo (for example "Ana_y_Luis.jpg" shows "Ana y Luis"), and that a file name starting with an underscore shows no name.
12. THE Volunteer_Guide SHALL explain how to edit a text in the Content_Config and how to change its Draft_Status from "borrador" to "revisado" after review.

### Requirement 23: Front page with photo carousel

**User Story:** As a Visitor, I want a front page with a carousel of dog photos, a short touching headline and a clear call to action, so that I feel the cause and go straight to the dogs.

#### Acceptance Criteria

1. THE Website SHALL include a Front_Page at index.html showing the Hero_Carousel, one headline from the Content_Config and a call-to-action link to the Catalog (perros.html).
2. WHEN the Site_Generator runs, THE Site_Generator SHALL list the Hero_Folder and SHALL classify, skip, download, verify and resize its files with the media classification and image pipeline of Requirements 4.8 to 4.11, 4.13 and 19, accepting only Image_Files.
3. IF the Hero_Folder contains a Video_File, THEN THE Site_Generator SHALL skip the file without downloading the file and SHALL report a warning naming the Hero_Folder, the file name and stating that the folder accepts only photos.
4. WHEN the Hero_Folder holds more than one accepted Hero_Photo, THE Hero_Carousel SHALL display one Hero_Photo at a time with a previous control, a next control and a pause control.
5. WHEN the Hero_Folder holds exactly one accepted Hero_Photo, THE Front_Page SHALL display the Hero_Photo as a static image without carousel controls.
6. IF the Hero_Folder holds no accepted Image_File, THEN THE Front_Page SHALL display a neutral placeholder image without carousel controls and THE Site_Generator SHALL report a warning stating that the Hero_Folder is empty.
7. THE Hero_Carousel SHALL allow operation of the previous, next and pause controls with the keyboard alone, as native buttons with Spanish accessible names.
8. WHILE the Visitor's system has the prefers-reduced-motion setting set to reduce, THE Hero_Carousel SHALL change the displayed Hero_Photo only WHEN the Visitor activates the previous or next control.
9. WHILE the prefers-reduced-motion setting is not set to reduce and the Hero_Carousel is not paused, THE Hero_Carousel SHALL advance to the next Hero_Photo every 6 seconds.
10. WHEN the Visitor activates the pause control, THE Hero_Carousel SHALL stop advancing automatically until the Visitor activates the control again, and SHALL update the accessible name of the control between "Pausar" and "Reanudar".
11. WHILE keyboard focus or the pointer is inside the Hero_Carousel, THE Hero_Carousel SHALL stop advancing automatically.
12. WHEN the Visitor activates the next control on the last Hero_Photo, THE Hero_Carousel SHALL display the first Hero_Photo, and WHEN the Visitor activates the previous control on the first Hero_Photo, THE Hero_Carousel SHALL display the last Hero_Photo.
13. THE Website SHALL provide for every Hero_Photo an alternative text taken from the Content_Config.
14. WHERE the client script does not run, THE Front_Page SHALL display the first Hero_Photo as a static image.

### Requirement 24: Volunteer photos from Google Drive

**User Story:** As a Maintainer, I want volunteer photos read from a "voluntarios" Drive folder with names taken from the file names, so that I can update the volunteer grid without editing code.

#### Acceptance Criteria

1. WHEN the Site_Generator runs, THE Site_Generator SHALL list the Volunteers_Folder identified by the GitHub Secret GOOGLE_VOLUNTEERS_FOLDER_ID.
2. THE Site_Generator SHALL classify, skip, download, verify and resize the files of the Volunteers_Folder with the media classification and image pipeline of Requirements 4.8 to 4.11, 4.13 and 19, accepting only Image_Files.
3. IF the Volunteers_Folder contains a Video_File, THEN THE Site_Generator SHALL skip the file without downloading the file and SHALL report a warning naming the Volunteers_Folder, the file name and stating that the folder accepts only photos.
4. THE Site_Generator SHALL derive the Volunteer_Caption of each Volunteer_Photo from the Drive file name by removing the last extension, turning every underscore into a space, collapsing repeated spaces and removing surrounding spaces.
5. WHEN the Drive file name of a Volunteer_Photo starts with an underscore, THE Site_Generator SHALL set the Volunteer_Caption to empty.
6. THE Site_Generator SHALL order the Volunteer_Photos by Drive file name, compared ignoring letter case and accents.
7. THE Site_Generator SHALL use the Drive file name only to derive the Volunteer_Caption text and the order, and SHALL name the output files as specified in Requirement 20.21.

### Requirement 25: FAQ page

**User Story:** As a Visitor, I want a page of frequent questions about PPP dogs, so that I understand what adopting a PPP dog involves before I apply.

#### Acceptance Criteria

1. THE Website SHALL include a FAQ_Page at faq.html displaying the FAQ_Entries of the Content_Config in configuration order.
2. THE FAQ_Page SHALL render each FAQ_Entry as one native details element whose summary element holds the question and whose content holds the answer.
3. WHEN the FAQ_Page loads, THE FAQ_Page SHALL display every FAQ_Entry collapsed.
4. THE Content_Config SHALL hold the FAQ_Entries as an ordered, configurable list with at least one entry, each made of a question, an answer, a Draft_Status and optional links made of a label and an https URL.
5. THE Content_Config SHALL hold as initial FAQ_Entries, in this order: "¿Qué significa PPP?", "¿Qué licencia necesito para adoptar un PPP?", the requirements of the Spanish PPP law (licencia, seguro de responsabilidad civil, registro, bozal y correa en espacios públicos) and "Consejos para convivir con un PPP".
6. WHEN the Visitor activates a FAQ_Entry link, THE Website SHALL open the link in a new browser tab with rel="noopener noreferrer".
7. IF a FAQ_Entry has an empty question or an empty answer, THEN THE Site_Generator SHALL terminate with a non-zero exit code and an error naming the offending entry.

### Requirement 26: Editable draft content

**User Story:** As the project owner, I want every section text kept in one content file with a review status, so that I can review and correct the copy in later iterations without changing code.

#### Acceptance Criteria

1. THE Content_Config SHALL hold every section text of the Website: the Front_Page headline, call-to-action label and Hero_Photo alternative text, the Who_We_Are page texts, the adoption steps, the Help_Block titles and texts, the Material_Items, the FAQ_Entries and the footer text.
2. THE Content_Config SHALL give each Content_Entry a text value and a Draft_Status equal to "borrador" or "revisado".
3. IF a Content_Entry has a Draft_Status other than "borrador" or "revisado", or has no Draft_Status, THEN THE Site_Generator SHALL terminate with a non-zero exit code and an error naming the text key of the entry.
4. IF a text key that a page of the Website requires is missing from the Content_Config, THEN THE Site_Generator SHALL terminate with a non-zero exit code and an error naming every missing text key and the page that requires the key.
5. THE Website SHALL display the text value of each Content_Entry and SHALL exclude the Draft_Status from every generated page.
6. WHEN the user changes a text value or a Draft_Status in the Content_Config, THE Site_Generator SHALL use the new value at the next build without any code change.
7. THE initial Content_Config SHALL hold Spanish draft texts with the Draft_Status "borrador", where the Front_Page headline has at most 90 characters, each FAQ answer has at most 900 characters and every other paragraph text has at most 400 characters.
