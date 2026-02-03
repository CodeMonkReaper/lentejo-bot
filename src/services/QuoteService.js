import fetch from "node-fetch";

class QuoteService {
  async getRandomQuote() {
    const res = await fetch("https://zenquotes.io/api/random");
    const data = await res.json();

    const quote = data[0];

    return {
      text: quote.q,
      author: quote.a
    };
  }
}

export default new QuoteService();
