import dotenv from "dotenv";
import axios from "axios";
import type { PipedrivePerson } from "./types/pipedrive";
import inputData from "./mappings/inputData.json";
import mappings from "./mappings/mappings.json";



dotenv.config();

const apiKey = process.env.PIPEDRIVE_API_KEY;
const companyDomain = process.env.PIPEDRIVE_COMPANY_DOMAIN;
const baseUrl = `https://${companyDomain}.pipedrive.com/v1`;

 const getNestedValue = (obj: any, path: string): any => {
  return path.split(".").reduce((acc, part) => acc && acc[part], obj);
};

const syncPdPerson = async (): Promise<PipedrivePerson> => {
  try {
    // 1. Build person object from mappings
    const personPayload: Record<string, any> = {};
    for (const map of mappings) {
      const { pipedriveKey, inputKey } = map;
      const value = getNestedValue(inputData, inputKey); 
      if (value !== undefined && value !== null) {
        personPayload[pipedriveKey] = value;
      }
    }

    if (!personPayload.name) {
      throw new Error("Name field is required but missing in input data.");
    }

    // 2. Search existing person
    const searchUrl = `${baseUrl}/persons/search?term=${encodeURIComponent(
      personPayload.name
    )}&api_token=${apiKey}`;
    const searchRes = await axios.get(searchUrl);

    let existingPerson = null;
    if (searchRes.data?.data?.items?.length > 0) {
      existingPerson = searchRes.data.data.items[0].item;
    }

    let finalPerson;
    if (existingPerson) {
      // 3a. Update existing
      const updateUrl = `${baseUrl}/persons/${existingPerson.id}?api_token=${apiKey}`;
      const updateRes = await axios.put(updateUrl, personPayload);
      finalPerson = updateRes.data.data;
    } else {
      // 3b. Create new
      const createUrl = `${baseUrl}/persons?api_token=${apiKey}`;
      const createRes = await axios.post(createUrl, personPayload);
      finalPerson = createRes.data.data;
    }

    return finalPerson as PipedrivePerson;
  } catch (error: any) {
    console.error(" Error syncing person: ", error.message || error);
    throw error;
  }
};


async function main() {
  try {
    const pipedrivePerson = await syncPdPerson();
    console.log(" Synced person:", pipedrivePerson);
  } catch (err) {
    console.error("Error:", err);
  }
}

main();
