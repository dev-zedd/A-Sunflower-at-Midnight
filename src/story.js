"use strict";

const $ = (selector, scope = document) => scope.querySelector(selector);
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const pristine = $("main").cloneNode(true);
const saveData = () => navigator.connection?.saveData || matchMedia("(prefers-reduced-data: reduce)").matches;

function startStory() {
  // A fresh copy of the opening also gives the SVG a fresh animation timeline.
  const lifetime = new AbortController();
  const on = (el, event, fn) => el.addEventListener(event, fn, {signal:lifetime.signal});
  const pending = new Set();
  function later(fn, ms) {
    const id = setTimeout(() => {pending.delete(id); fn()}, ms);
    pending.add(id);
    return id;
  }
  const observers = [];
  const clock = $("#midnight");
  const note = $("#note");
  const reply = $("#answer");
  const audio = $("audio");

  function readFrom(el) {
    el.focus({preventScroll:true});
    el.scrollIntoView({block:"start", behavior:reduce.matches ? "instant" : "smooth"});
  }
  on(clock, "click", event => {
    if (clock.disabled) return;
    const keyboard = event.detail === 0;
    clock.disabled = true;
    clock.classList.add("blooming");
    $("#aki-midnight").classList.remove("is-waiting");
    function present() {
      if ($(".cover").classList.contains("opened")) return;
      $(".cover").classList.add("opened");
      $(".after-bloom").hidden = false;
      if (keyboard) note.focus({preventScroll:true});
    }
    if (reduce.matches || !clock.getAnimations?.({subtree:true}).length) present();
    else {
      on(reduce, "change", present);
      later(present, 5050);
    }
  });
  on(note, "click", () => {
    if ($("#letter").hidden) {
      $("#letter").hidden = false;
      note.setAttribute("aria-expanded","true");
    }
    readFrom($("#letter-top"));
  });

  // Only the revealed drawing is eligible to play. The PNG also doubles as
  // its permanent last frame, even when media playback is unavailable.
  function prepareDrawing(id) {
    const art = $(id);
    const video = $("video",art);
    const still = $("img",art);
    const skip = $(".finish",art);
    const jar = id === "#kimchi";
    const whisper = $("#whisper");
    let observer, watchdog, done = false;
    still.loading = "eager";

    function punchline() {
      if (jar) $(".punchline").classList.add("visible");
    }
    function finish() {
      if (done || lifetime.signal.aborted) return;
      done = true;
      observer?.disconnect();
      clearTimeout(watchdog);
      video.pause();
      art.classList.remove("drawing-now");
      art.classList.add("finished");
      if (jar) whisper.hidden = false;
      punchline();
      if (document.activeElement === skip) (jar ? whisper : $("#save")).focus({preventScroll:true});
      skip.hidden = true;
    }
    if (reduce.matches || saveData() || !("IntersectionObserver" in window) || !video.canPlayType("video/mp4")) {
      finish();
      return;
    }
    function stalled() {
      clearTimeout(watchdog);
      watchdog = later(finish, 5000);
    }
    on(skip,"click",finish);
    on(video,"error",finish);
    on(video,"ended",finish);
    on(video,"playing",() => {
      if (done) return video.pause();
      art.classList.add("drawing-now");
      stalled();
    });
    on(video,"timeupdate",() => {
      if (done) return;
      if (video.currentTime >= 3.77) punchline();
      stalled();
    });
    on(reduce,"change",() => {if (reduce.matches) finish()});
    video.muted = true;
    video.src = video.dataset.src;
    observer = new IntersectionObserver(entries => {
      if (done || !entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= .32)) return;
      observer.disconnect();
      if (reduce.matches || saveData()) return finish();
      stalled();
      try {video.play()?.catch(finish)} catch {finish()}
    }, {threshold:[.32]});
    // The finish button is ready immediately, including the beat before
    // the first pencil stroke. Recheck visibility after the page unfolds.
    if (jar) later(() => {if (!done) observer.observe(art)}, 850);
    else observer.observe(art);
    observers.push(observer);
  }

  on(reply, "click", () => {
    if (reply.hidden) return;
    reply.setAttribute("aria-expanded","true");
    $(".reply").textContent = "meow.";
    $("#corner").classList.add("answered");
    reply.hidden = true;
    const unfold = () => {
      $("#surprise").hidden = false;
      $("#ending").hidden = false;
      readFrom($(".setup"));
      prepareDrawing("#kimchi");
      prepareDrawing("#garden");
    };
    if (reduce.matches) unfold();
    else later(unfold, 1320);
  });
  on($("#whisper"), "click", () => {
    const whispers = $(".whispers");
    whispers.hidden = false;
    if (!reduce.matches) whispers.getAnimations({subtree:true}).forEach(animation => {
      animation.currentTime = 0;
      animation.play();
    });
    whispers.scrollIntoView({block:"nearest",behavior:reduce.matches ? "instant" : "smooth"});
  });

  const music = $(".dedication-song");
  const play = $("#play");
  const sound = $("#sound");
  function displayPlayback(playing) {
    music.classList.toggle("playing",playing);
    play.setAttribute("aria-label", (playing ? "pause" : "play") + " little things");
  }
  on(play,"click", async () => {
    $(".audio-status").textContent = "";
    if (!audio.paused) return audio.pause();
    if (!audio.src) audio.src = audio.dataset.src;
    try {await audio.play()} catch {
      if (lifetime.signal.aborted) return;
      displayPlayback(false);
      $(".audio-status").textContent = "the tape couldn’t play. tap to try again.";
    }
  });
  on(audio,"playing",() => displayPlayback(true));
  for (const event of ["pause","waiting","ended","error"]) on(audio,event,() => displayPlayback(false));
  on(sound,"click", () => {
    audio.muted = !audio.muted;
    music.classList.toggle("is-muted", audio.muted);
    sound.setAttribute("aria-label",audio.muted ? "unmute" : "mute");
  });

  // The supplied portrait is already exactly 1080 × 1920. A normal link
  // saves the clean file and opens it for long-press on browsers without download.
  on($("#again"),"click",() => {
    lifetime.abort();
    for (const id of pending) clearTimeout(id);
    for (const observer of observers) observer.disconnect();
    for (const media of document.querySelectorAll("video,audio")) {
      media.pause();
      media.removeAttribute("src");
      media.load();
    }
    $("main").replaceWith(pristine.cloneNode(true));
    startStory();
    window.scrollTo({top:0,behavior:"instant"});
    $("#midnight").focus({preventScroll:true});
  });
}
startStory();
