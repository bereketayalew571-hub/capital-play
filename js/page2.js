const signInBtn = document.getElementById("signInBtn");
const createAccountBtn = document.getElementById("createAccountBtn");

signInBtn.addEventListener("click", () => {
  window.location.href = "page3.html?mode=signin";
});

createAccountBtn.addEventListener("click", () => {
  window.location.href = "page3.html?mode=signup";
});