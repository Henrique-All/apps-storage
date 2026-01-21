import axios from "axios";

export const apiUsers = axios.create({
  baseURL: "http://172.16.1.20:5000/v1/test", //prod
});
